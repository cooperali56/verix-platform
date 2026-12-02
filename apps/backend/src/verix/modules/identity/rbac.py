from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from uuid import UUID

import structlog
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from verix.modules.audit.public import (
    ASSIGN,
    ROLE_CREATE,
    ROLE_DELETE,
    ROLE_UPDATE,
    USER_DELETE,
    USER_STATUS,
    transaction_event,
)

from .application import Identity, Principal
from .authorization import Conflict, Forbidden, Missing, Unauthenticated, lock_rbac
from .models import Role, RolePermission, User, UserRole
from .permissions import PROTECTED_PERMISSIONS, SUPER_ADMIN, Permission

log = structlog.stdlib.get_logger(__name__)


@dataclass(frozen=True, slots=True)
class RoleDetails:
    id: UUID
    business_number: str
    name: str
    builtin: bool
    permissions: list[Permission]


@dataclass(frozen=True, slots=True)
class Membership:
    id: UUID
    business_number: str
    username: str
    enabled: bool
    roles: list[UUID]


class Rbac:
    def __init__(self, sessions: async_sessionmaker[AsyncSession], identity: Identity) -> None:
        self._sessions = sessions
        self._identity = identity

    async def require(self, token: str, permission: Permission) -> Principal:
        actor = await self._identity.current_user(token)
        if actor is None:
            raise Unauthenticated
        if not actor.access.allows(permission):
            raise Forbidden
        return actor

    @asynccontextmanager
    async def mutation(
        self, token: str, permission: Permission
    ) -> AsyncGenerator[tuple[AsyncSession, Principal]]:
        async with self._sessions.begin() as db:
            await lock_rbac(db)
            actor = await self._identity.current_user(token, db)
            if actor is None:
                raise Unauthenticated
            if not actor.access.allows(permission):
                raise Forbidden
            yield db, actor

    async def list_roles(self, token: str) -> list[RoleDetails]:
        await self.require(token, Permission.ROLE_READ)
        async with self._sessions() as db:
            rows = await db.execute(
                select(Role, RolePermission.permission_code)
                .outerjoin(RolePermission, RolePermission.role_id == Role.id)
                .order_by(Role.builtin.desc(), Role.name, RolePermission.permission_code)
            )
            roles: dict[UUID, RoleDetails] = {}
            for role, code in rows:
                detail = roles.setdefault(
                    role.id, RoleDetails(role.id, role.business_number, role.name, role.builtin, [])
                )
                if code in Permission:
                    detail.permissions.append(Permission(code))
            return list(roles.values())

    @staticmethod
    def _delegable(actor: Principal, codes: set[Permission]) -> None:
        if codes & PROTECTED_PERMISSIONS or not codes <= actor.access.permissions:
            raise Forbidden

    async def save_role(
        self, token: str, role_id: UUID | None, name: str, codes: set[Permission]
    ) -> RoleDetails:
        permission = Permission.ROLE_CREATE if role_id is None else Permission.ROLE_UPDATE
        async with self.mutation(token, permission) as (db, actor):
            self._delegable(actor, codes)
            prior_name: str | None = None
            prior_codes: list[str] = []
            if role_id is None:
                role = Role(name=name, builtin=False)
            else:
                role, prior_codes = await self._editable_role(db, actor, role_id)
                prior_name = role.name
            duplicate = select(Role.id).where(func.lower(Role.name) == name.lower())
            if role_id is not None:
                duplicate = duplicate.where(Role.id != role_id)
            if await db.scalar(duplicate):
                raise Conflict
            if role_id is None:
                db.add(role)
                await db.flush()
            else:
                role.name = name
                await db.execute(delete(RolePermission).where(RolePermission.role_id == role.id))
            db.add_all(RolePermission(role_id=role.id, permission_code=code) for code in codes)
            result = RoleDetails(role.id, role.business_number, role.name, False, sorted(codes))
            transaction_event(
                db,
                ROLE_CREATE if role_id is None else ROLE_UPDATE,
                actor_id=actor.id,
                resource_id=role.id,
                before={"name": prior_name, "permissions": prior_codes} if role_id else None,
                after={"name": role.name, "permissions": sorted(str(code) for code in codes)},
            )
        log.info("rbac_role_saved", actor_id=str(actor.id), role_id=str(result.id))
        return result

    async def _editable_role(
        self, db: AsyncSession, actor: Principal, role_id: UUID
    ) -> tuple[Role, list[str]]:
        role = await db.get(Role, role_id)
        if role is None:
            raise Missing
        if role.builtin:
            raise Forbidden
        codes = await db.scalars(
            select(RolePermission.permission_code).where(RolePermission.role_id == role.id)
        )
        existing = set(codes)
        # Unknown registered codes remain protected until this binary understands them.
        if not existing <= actor.access.permissions or existing & PROTECTED_PERMISSIONS:
            raise Forbidden
        return role, sorted(existing)

    async def delete_role(self, token: str, role_id: UUID) -> None:
        async with self.mutation(token, Permission.ROLE_DELETE) as (db, actor):
            role, codes = await self._editable_role(db, actor, role_id)
            if await db.scalar(
                select(UserRole.user_id).where(UserRole.role_id == role_id).limit(1)
            ):
                raise Conflict
            transaction_event(
                db,
                ROLE_DELETE,
                actor_id=actor.id,
                resource_id=role.id,
                before={"name": role.name, "permissions": codes},
            )
            await db.delete(role)
        log.info("rbac_role_deleted", actor_id=str(actor.id), role_id=str(role_id))

    async def list_members(self, token: str) -> list[Membership]:
        actor = await self.require(token, Permission.USER_ASSIGN)
        if not actor.access.super_admin:
            raise Forbidden
        async with self._sessions() as db:
            rows = await db.execute(
                select(User.id, User.business_number, User.username, User.enabled, UserRole.role_id)
                .outerjoin(UserRole, UserRole.user_id == User.id)
                .order_by(User.username, UserRole.role_id)
            )
            members: dict[UUID, Membership] = {}
            for user_id, number, username, enabled, role_id in rows:
                member = members.setdefault(
                    user_id, Membership(user_id, number, username, enabled, [])
                )
                if role_id is not None:
                    member.roles.append(role_id)
            return list(members.values())

    async def set_member(
        self,
        token: str,
        user_id: UUID,
        *,
        roles: set[UUID] | None = None,
        enabled: bool | None = None,
        remove: bool = False,
    ) -> None:
        permission = Permission.USER_ASSIGN if roles is not None else Permission.USER_STATUS
        async with self.mutation(token, permission) as (db, actor):
            if not actor.access.super_admin:
                raise Forbidden
            user = await db.get(User, user_id, with_for_update=True)
            if user is None:
                raise Missing
            super_id = await db.scalar(
                select(Role.id).where(Role.builtin.is_(True), Role.name == SUPER_ADMIN)
            )
            if super_id is None:
                raise Forbidden
            current = set(
                await db.scalars(select(UserRole.role_id).where(UserRole.user_id == user_id))
            )
            removes_super = (
                remove or enabled is False or (roles is not None and super_id not in roles)
            )
            if user.enabled and super_id in current and removes_super:
                other = await db.scalar(
                    select(User.id)
                    .join(UserRole, UserRole.user_id == User.id)
                    .where(User.id != user_id, User.enabled.is_(True), UserRole.role_id == super_id)
                    .limit(1)
                )
                if other is None:
                    raise Conflict
            was_enabled = user.enabled
            if roles is not None:
                if super_id in roles and user.password_hash is None:
                    raise Conflict
                existing = set(await db.scalars(select(Role.id).where(Role.id.in_(roles))))
                if existing != roles:
                    raise Missing
                await db.execute(delete(UserRole).where(UserRole.user_id == user_id))
                db.add_all(UserRole(user_id=user_id, role_id=role_id) for role_id in roles)
                user.is_admin = super_id in roles  # Compatibility for a downgrade to P05-01.
            if remove:
                await db.delete(user)
            elif enabled is not None:
                user.enabled = enabled
                if not enabled:
                    user.sessions_valid_after = datetime.now(UTC)
                    user.reset_digest = None
                    user.reset_expires_at = None
            if roles is not None:
                transaction_event(
                    db,
                    ASSIGN,
                    actor_id=actor.id,
                    resource_id=user_id,
                    before={"roles": sorted(map(str, current))},
                    after={"roles": sorted(map(str, roles))},
                )
            elif remove:
                transaction_event(
                    db,
                    USER_DELETE,
                    actor_id=actor.id,
                    resource_id=user_id,
                    before={"enabled": was_enabled, "roles": sorted(map(str, current))},
                )
            elif enabled is not None:
                transaction_event(
                    db,
                    USER_STATUS,
                    actor_id=actor.id,
                    resource_id=user_id,
                    before={"enabled": was_enabled},
                    after={"enabled": enabled},
                )
        log.info(
            "rbac_membership_changed",
            actor_id=str(actor.id),
            user_id=str(user_id),
            role_change=roles is not None,
            enabled=enabled,
            removed=remove,
        )
