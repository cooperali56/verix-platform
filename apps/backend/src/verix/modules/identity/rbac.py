from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from uuid import UUID

import structlog
from sqlalchemy import delete, func, or_, select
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
from .permissions import (
    PERMISSION_BY_CODE,
    PROTECTED_PERMISSIONS,
    SUPER_ADMIN,
    Permission,
    PermissionDefinition,
)

log = structlog.stdlib.get_logger(__name__)


@dataclass(frozen=True, slots=True)
class RoleDetails:
    id: UUID
    business_number: str
    name: str
    display_name: str | None
    description: str | None
    builtin: bool
    enabled: bool
    created_at: datetime
    permissions: list[Permission]
    user_count: int
    permission_count: int


@dataclass(frozen=True, slots=True)
class RoleStats:
    total: int
    enabled: int
    builtin: int


@dataclass(frozen=True, slots=True)
class RoleListing:
    roles: list[RoleDetails]
    stats: RoleStats
    total: int
    limit: int | None
    offset: int


@dataclass(frozen=True, slots=True)
class Membership:
    id: UUID
    business_number: str
    username: str
    display_name: str | None
    enabled: bool
    roles: list[UUID]


@dataclass(frozen=True, slots=True)
class RoleMember:
    id: UUID
    business_number: str
    username: str
    display_name: str | None
    enabled: bool


@dataclass(frozen=True, slots=True)
class PermissionRole:
    id: UUID
    name: str
    display_name: str | None
    builtin: bool
    enabled: bool


@dataclass(frozen=True, slots=True)
class PermissionDetails:
    code: Permission
    name: str
    module: str
    description: str
    protected: bool
    role_count: int


@dataclass(frozen=True, slots=True)
class PermissionRoleListing:
    permission: PermissionDetails
    roles: list[PermissionRole]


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

    @staticmethod
    def _delegable(actor: Principal, codes: set[Permission]) -> None:
        if codes & PROTECTED_PERMISSIONS or not codes <= actor.access.permissions:
            raise Forbidden

    async def list_roles(
        self,
        token: str,
        *,
        query: str = "",
        enabled: bool | None = None,
        builtin: bool | None = None,
        limit: int | None = None,
        offset: int = 0,
    ) -> RoleListing:
        await self.require(token, Permission.ROLE_READ)
        statement = select(Role)
        if query:
            needle = query.strip()
            statement = statement.where(
                or_(
                    Role.name.icontains(needle, autoescape=True),
                    Role.display_name.icontains(needle, autoescape=True),
                    Role.description.icontains(needle, autoescape=True),
                    Role.business_number == needle.upper(),
                )
            )
        if enabled is not None:
            statement = statement.where(Role.enabled.is_(enabled))
        if builtin is not None:
            statement = statement.where(Role.builtin.is_(builtin))
        async with self._sessions() as db:
            total = await db.scalar(select(func.count()).select_from(statement.subquery())) or 0
            ordered = statement.order_by(Role.builtin.desc(), Role.name)
            if limit is not None:
                ordered = ordered.offset(offset).limit(limit)
            roles = list(await db.scalars(ordered))
            details = await self._details(db, roles)
            total_roles, enabled_roles, builtin_roles = (
                await db.execute(
                    select(
                        func.count(Role.id),
                        func.count(Role.id).filter(Role.enabled.is_(True)),
                        func.count(Role.id).filter(Role.builtin.is_(True)),
                    )
                )
            ).one()
            return RoleListing(
                roles=details,
                stats=RoleStats(
                    total=total_roles or 0,
                    enabled=enabled_roles or 0,
                    builtin=builtin_roles or 0,
                ),
                total=total,
                limit=limit,
                offset=offset,
            )

    async def role_details(self, token: str, role_id: UUID) -> RoleDetails:
        await self.require(token, Permission.ROLE_READ)
        async with self._sessions() as db:
            role = await db.get(Role, role_id)
            if role is None:
                raise Missing
            return (await self._details(db, [role]))[0]

    async def _details(self, db: AsyncSession, roles: list[Role]) -> list[RoleDetails]:
        if not roles:
            return []
        role_ids = [role.id for role in roles]
        permissions: dict[UUID, list[Permission]] = {role_id: [] for role_id in role_ids}
        for role_id, code in await db.execute(
            select(RolePermission.role_id, RolePermission.permission_code)
            .where(RolePermission.role_id.in_(role_ids))
            .order_by(RolePermission.permission_code)
        ):
            if code in Permission:
                permissions[role_id].append(Permission(code))
        user_counts: dict[UUID, int] = {}
        for role_id, count in await db.execute(
            select(UserRole.role_id, func.count())
            .where(UserRole.role_id.in_(role_ids))
            .group_by(UserRole.role_id)
        ):
            user_counts[role_id] = count
        permission_counts = {role_id: len(codes) for role_id, codes in permissions.items()}
        return [
            RoleDetails(
                id=role.id,
                business_number=role.business_number,
                name=role.name,
                display_name=role.display_name,
                description=role.description,
                builtin=role.builtin,
                enabled=role.enabled,
                created_at=role.created_at,
                permissions=permissions[role.id],
                user_count=user_counts.get(role.id, 0),
                permission_count=permission_counts[role.id],
            )
            for role in roles
        ]

    async def save_role(
        self,
        token: str,
        role_id: UUID | None,
        name: str,
        display_name: str | None,
        description: str | None,
        codes: set[Permission],
    ) -> RoleDetails:
        permission = Permission.ROLE_CREATE if role_id is None else Permission.ROLE_UPDATE
        async with self.mutation(token, permission) as (db, actor):
            self._delegable(actor, codes)
            duplicate = select(Role.id).where(func.lower(Role.name) == name.lower())
            if role_id is not None:
                duplicate = duplicate.where(Role.id != role_id)
            if await db.scalar(duplicate):
                raise Conflict
            prior_name: str | None = None
            prior_codes: list[str] = []
            if role_id is None:
                role = Role(
                    name=name,
                    display_name=display_name or name,
                    description=description,
                    builtin=False,
                    enabled=True,
                    created_at=datetime.now(UTC),
                )
                db.add(role)
                await db.flush()
            else:
                role, prior_codes = await self._editable_role(db, actor, role_id)
                prior_name = role.name
                role.name = name
                role.display_name = display_name or name
                role.description = description
                await db.execute(delete(RolePermission).where(RolePermission.role_id == role.id))
            db.add_all(RolePermission(role_id=role.id, permission_code=code) for code in codes)
            await db.flush()
            result = (await self._details(db, [role]))[0]
            transaction_event(
                db,
                ROLE_CREATE if role_id is None else ROLE_UPDATE,
                actor_id=actor.id,
                resource_id=role.id,
                before={"name": prior_name, "permissions": prior_codes} if role_id else None,
                after={
                    "name": role.name,
                    "display_name": role.display_name,
                    "enabled": role.enabled,
                    "permissions": sorted(str(code) for code in codes),
                },
            )
        log.info("rbac_role_saved", actor_id=str(actor.id), role_id=str(result.id))
        return result

    async def set_role_status(self, token: str, role_id: UUID, enabled: bool) -> None:
        async with self.mutation(token, Permission.ROLE_UPDATE) as (db, actor):
            role = await db.get(Role, role_id, with_for_update=True)
            if role is None:
                raise Missing
            if role.builtin:
                raise Forbidden
            previous = role.enabled
            role.enabled = enabled
            transaction_event(
                db,
                ROLE_UPDATE,
                actor_id=actor.id,
                resource_id=role.id,
                before={"enabled": previous, "name": role.name},
                after={"enabled": enabled, "name": role.name},
            )
        log.info(
            "rbac_role_status_changed",
            actor_id=str(actor.id),
            role_id=str(role_id),
            enabled=enabled,
        )

    async def _editable_role(
        self, db: AsyncSession, actor: Principal, role_id: UUID
    ) -> tuple[Role, list[str]]:
        role = await db.get(Role, role_id, with_for_update=True)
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
                select(
                    User.id,
                    User.business_number,
                    User.username,
                    User.display_name,
                    User.enabled,
                    UserRole.role_id,
                )
                .outerjoin(UserRole, UserRole.user_id == User.id)
                .order_by(User.username, UserRole.role_id)
            )
            members: dict[UUID, Membership] = {}
            for user_id, number, username, display_name, enabled, role_id in rows:
                member = members.setdefault(
                    user_id,
                    Membership(user_id, number, username, display_name, enabled, []),
                )
                if role_id is not None:
                    member.roles.append(role_id)
            return list(members.values())

    async def role_members(self, token: str, role_id: UUID) -> list[RoleMember]:
        await self.require(token, Permission.USER_READ)
        async with self._sessions() as db:
            if await db.get(Role, role_id) is None:
                raise Missing
            rows = await db.execute(
                select(
                    User.id,
                    User.business_number,
                    User.username,
                    User.display_name,
                    User.enabled,
                )
                .join(UserRole, UserRole.user_id == User.id)
                .where(UserRole.role_id == role_id)
                .order_by(User.username)
                .limit(200)
            )
            return [RoleMember(*row) for row in rows]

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
                role_rows = (
                    await db.execute(select(Role.id, Role.enabled).where(Role.id.in_(roles)))
                ).all()
                existing = {role_id for role_id, _ in role_rows}
                if existing != roles:
                    raise Missing
                if any(
                    not role_enabled and role_id not in current
                    for role_id, role_enabled in role_rows
                ):
                    raise Conflict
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

    async def list_permissions(self, token: str) -> list[PermissionDetails]:
        await self.require(token, Permission.PERMISSION_READ)
        async with self._sessions() as db:
            counts: dict[str, int] = {}
            for permission_code, count in await db.execute(
                select(RolePermission.permission_code, func.count()).group_by(
                    RolePermission.permission_code
                )
            ):
                counts[permission_code] = count
        definitions: list[PermissionDefinition] = [
            PERMISSION_BY_CODE[permission] for permission in Permission
        ]
        return [
            PermissionDetails(
                code=definition.code,
                name=definition.name,
                module=definition.module,
                description=definition.description,
                protected=definition.protected,
                role_count=counts.get(str(definition.code), 0),
            )
            for definition in sorted(definitions, key=lambda item: (item.module, item.code))
        ]

    async def permission_details(self, token: str, code: Permission) -> PermissionRoleListing:
        await self.require(token, Permission.PERMISSION_READ)
        definition = PERMISSION_BY_CODE.get(code)
        if definition is None:
            raise Missing
        async with self._sessions() as db:
            rows = (
                await db.execute(
                    select(Role.id, Role.name, Role.display_name, Role.builtin, Role.enabled)
                    .join(RolePermission, RolePermission.role_id == Role.id)
                    .where(RolePermission.permission_code == str(code))
                    .order_by(Role.builtin.desc(), Role.name)
                )
            ).all()
        return PermissionRoleListing(
            permission=PermissionDetails(
                code=definition.code,
                name=definition.name,
                module=definition.module,
                description=definition.description,
                protected=definition.protected,
                role_count=len(rows),
            ),
            roles=[PermissionRole(*row) for row in rows],
        )
