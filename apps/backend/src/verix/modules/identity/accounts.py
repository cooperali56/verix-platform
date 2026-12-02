from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from hashlib import sha256
from hmac import compare_digest
from uuid import UUID

import structlog
from sqlalchemy import func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from verix.core.audit_context import identify_actor
from verix.modules.audit.contracts import Snapshot
from verix.modules.audit.public import (
    PASSWORD,
    PROFILE,
    RECOVER,
    RESET,
    SESSION,
    SESSIONS,
    USER_CREATE,
    USER_UPDATE,
    transaction_event,
)
from verix.shared.pagination import Page, PageQuery

from .application import Identity, Principal
from .authorization import Conflict, Forbidden, Missing, Unauthenticated, access_for
from .credentials import LocalPasswords
from .models import AuthSession, LoginRecord, User, UserRole
from .permissions import Permission
from .rate_limit import LoginLimiter
from .rbac import Rbac

log = structlog.stdlib.get_logger(__name__)
RESET_LIFETIME = timedelta(minutes=30)


@dataclass(frozen=True, slots=True)
class UserDetails:
    id: UUID
    business_number: str
    username: str
    display_name: str | None
    enabled: bool
    created_at: datetime
    roles: list[UUID]


@dataclass(frozen=True, slots=True)
class Profile:
    username: str
    display_name: str | None


@dataclass(frozen=True, slots=True)
class SessionDetails:
    id: UUID
    created_at: datetime
    expires_at: datetime
    current: bool


@dataclass(frozen=True, slots=True)
class LoginDetails:
    occurred_at: datetime
    success: bool


class InvalidCredential(Exception):
    pass


class Accounts:
    def __init__(
        self,
        sessions: async_sessionmaker[AsyncSession],
        identity: Identity,
        rbac: Rbac,
        passwords: LocalPasswords,
        limiter: LoginLimiter,
    ) -> None:
        self._sessions = sessions
        self._identity = identity
        self._rbac = rbac
        self._passwords = passwords
        self._limiter = limiter

    @asynccontextmanager
    async def _self(
        self, token: str, *, write: bool = False
    ) -> AsyncGenerator[tuple[AsyncSession, User, Principal]]:
        async with self._sessions.begin() as db:
            actor = await self._identity.current_user(token, db)
            if actor is None:
                raise Unauthenticated
            user = await db.get(User, actor.id, with_for_update=write)
            if user is None or (write and await self._identity.current_user(token, db) is None):
                raise Unauthenticated
            yield db, user, actor

    async def list_users(
        self, token: str, page: PageQuery, query: str, enabled: bool | None, role_id: UUID | None
    ) -> Page[UserDetails]:
        await self._rbac.require(token, Permission.USER_READ)
        statement = select(User)
        if query:
            statement = statement.where(
                or_(
                    User.business_number == query.strip().upper(),
                    User.username.icontains(query, autoescape=True),
                    User.display_name.icontains(query, autoescape=True),
                )
            )
        if enabled is not None:
            statement = statement.where(User.enabled == enabled)
        if role_id is not None:
            statement = statement.where(
                select(UserRole.user_id)
                .where(UserRole.user_id == User.id, UserRole.role_id == role_id)
                .exists()
            )
        async with self._sessions() as db:
            total = await db.scalar(select(func.count()).select_from(statement.subquery()))
            users = list(
                await db.scalars(
                    statement.order_by(User.username, User.id).offset(page.offset).limit(page.limit)
                )
            )
            roles = await self._roles(db, [user.id for user in users])
            return Page[UserDetails](
                items=[self._describe(user, roles.get(user.id, [])) for user in users],
                total=total or 0,
                limit=page.limit,
                offset=page.offset,
            )

    async def user_details(self, token: str, user_id: UUID) -> UserDetails:
        await self._rbac.require(token, Permission.USER_READ)
        async with self._sessions() as db:
            user = await db.get(User, user_id)
            if user is None:
                raise Missing
            return self._describe(user, (await self._roles(db, [user.id])).get(user.id, []))

    async def save_user(
        self,
        token: str,
        user_id: UUID | None,
        username: str,
        display_name: str | None,
        digest: str | None = None,
    ) -> UserDetails:
        action = Permission.USER_CREATE if user_id is None else Permission.USER_UPDATE
        async with self._rbac.mutation(token, action) as (db, actor):
            if not actor.access.super_admin:
                raise Forbidden
            exists = select(User.id).where(User.username == username)
            if user_id is not None:
                exists = exists.where(User.id != user_id)
            if await db.scalar(exists):
                raise Conflict
            before: Snapshot | None = None
            if user_id is None:
                user = User(
                    username=username,
                    display_name=display_name,
                    enabled=True,
                    is_admin=False,
                    created_at=datetime.now(UTC),
                )
                user.reset_digest = digest
                user.reset_expires_at = datetime.now(UTC) + RESET_LIFETIME
                db.add(user)
                await db.flush()
            else:
                user = await db.get(User, user_id, with_for_update=True)
                if user is None:
                    raise Missing
                before = {"username": user.username, "display_name": user.display_name}
                user.username = username
                user.display_name = display_name
            result = self._describe(user, (await self._roles(db, [user.id])).get(user.id, []))
            transaction_event(
                db,
                USER_CREATE if user_id is None else USER_UPDATE,
                actor_id=actor.id,
                resource_id=user.id,
                before=before,
                after={
                    "username": user.username,
                    "display_name": user.display_name,
                    "enabled": user.enabled,
                },
            )
        log.info(
            "account_created" if user_id is None else "account_updated",
            actor_id=str(actor.id),
            user_id=str(result.id),
            result="success",
        )
        return result

    async def reset(self, token: str, user_id: UUID, digest: str) -> None:
        async with self._rbac.mutation(token, Permission.USER_RESET) as (db, actor):
            if not actor.access.super_admin:
                raise Forbidden
            user = await db.get(User, user_id, with_for_update=True)
            if user is None:
                raise Missing
            if not user.enabled:
                raise Conflict
            # Preserve the super administrator's login path until recovery is redeemed.
            if not (await access_for(db, user.id)).super_admin:
                user.password_hash = None
            now = datetime.now(UTC)
            user.sessions_valid_after = now
            user.reset_digest = digest
            user.reset_expires_at = now + RESET_LIFETIME
            transaction_event(db, RESET, actor_id=actor.id, resource_id=user_id)
        log.info(
            "account_reset_issued", actor_id=str(actor.id), user_id=str(user_id), result="success"
        )

    async def redeem(self, username: str, code: str, password: str) -> None:
        await self._limiter.reserve(username)
        digest = sha256(code.encode("ascii")).hexdigest()
        async with self._sessions.begin() as db:
            user = await db.scalar(select(User).where(User.username == username).with_for_update())
            now = datetime.now(UTC)
            if user is not None:
                identify_actor(user.id)
            if (
                user is None
                or not user.enabled
                or user.reset_digest is None
                or user.reset_expires_at is None
                or user.reset_expires_at <= now
                or not compare_digest(user.reset_digest, digest)
            ):
                raise InvalidCredential
            user.password_hash = await self._passwords.hash(password)
            user.reset_digest = user.reset_expires_at = None
            user.sessions_valid_after = datetime.now(UTC)
            transaction_event(db, RECOVER, actor_id=user.id, resource_id=user.id)
        log.info(
            "account_reset_redeemed", actor_id=str(user.id), user_id=str(user.id), result="success"
        )

    async def profile(
        self, token: str, display_name: str | None = None, *, write: bool = False
    ) -> Profile:
        async with self._self(token, write=write) as (db, user, actor):
            if write:
                transaction_event(
                    db,
                    PROFILE,
                    actor_id=actor.id,
                    resource_id=user.id,
                    before={"display_name": user.display_name},
                    after={"display_name": display_name},
                )
                user.display_name = display_name
            result = Profile(user.username, user.display_name)
        if write:
            log.info("profile_updated", actor_id=str(actor.id), result="success")
        return result

    async def change_password(self, token: str, current: str, new: str) -> None:
        async with self._self(token, write=True) as (db, user, actor):
            await self._limiter.reserve(user.username)
            valid, _ = await self._passwords.verify(current, user.password_hash)
            if not valid:
                raise InvalidCredential
            user.password_hash = await self._passwords.hash(new)
            user.reset_digest = user.reset_expires_at = None
            await db.execute(
                update(AuthSession)
                .where(
                    AuthSession.user_id == user.id,
                    AuthSession.id != actor.session_id,
                    AuthSession.revoked_at.is_(None),
                )
                .values(revoked_at=datetime.now(UTC))
            )
            transaction_event(db, PASSWORD, actor_id=actor.id, resource_id=user.id)
        log.info("account_password_changed", actor_id=str(actor.id), result="success")

    async def sessions(self, token: str) -> list[SessionDetails]:
        async with self._self(token) as (db, user, actor):
            active = select(AuthSession).where(
                AuthSession.user_id == user.id,
                AuthSession.revoked_at.is_(None),
                AuthSession.expires_at > datetime.now(UTC),
            )
            if user.sessions_valid_after is not None:
                active = active.where(AuthSession.created_at > user.sessions_valid_after)
            rows = await db.scalars(active.order_by(AuthSession.created_at.desc()))
            return [
                SessionDetails(row.id, row.created_at, row.expires_at, row.id == actor.session_id)
                for row in rows
            ]

    async def revoke(self, token: str, session_id: UUID | None) -> None:
        async with self._self(token, write=True) as (db, user, actor):
            if session_id == actor.session_id:
                raise Conflict
            target = update(AuthSession).where(
                AuthSession.user_id == user.id,
                AuthSession.id != actor.session_id,
                AuthSession.revoked_at.is_(None),
            )
            if session_id is not None:
                target = target.where(AuthSession.id == session_id)
            changed = list(
                await db.scalars(
                    target.values(revoked_at=datetime.now(UTC)).returning(AuthSession.id)
                )
            )
            if session_id is not None and not changed:
                raise Missing
            transaction_event(
                db,
                SESSION if session_id else SESSIONS,
                actor_id=actor.id,
                resource_id=session_id or user.id,
                after={"count": len(changed)},
            )
        log.info(
            "account_sessions_revoked",
            actor_id=str(actor.id),
            session_id=str(session_id) if session_id else None,
            count=len(changed),
            result="success",
        )

    async def login_records(self, token: str, user_id: UUID | None = None) -> list[LoginDetails]:
        if user_id is None:
            actor = await self._identity.current_user(token)
            if actor is None:
                raise Unauthenticated
            user_id = actor.id
        else:
            await self._rbac.require(token, Permission.USER_READ)
        async with self._sessions() as db:
            rows = await db.scalars(
                select(LoginRecord)
                .where(LoginRecord.user_id == user_id)
                .order_by(LoginRecord.occurred_at.desc(), LoginRecord.id)
                .limit(50)
            )
            return [LoginDetails(row.occurred_at, row.success) for row in rows]

    @staticmethod
    def _describe(user: User, roles: list[UUID]) -> UserDetails:
        return UserDetails(
            user.id,
            user.business_number,
            user.username,
            user.display_name,
            user.enabled,
            user.created_at,
            roles,
        )

    @staticmethod
    async def _roles(db: AsyncSession, user_ids: list[UUID]) -> dict[UUID, list[UUID]]:
        rows = await db.execute(
            select(UserRole.user_id, UserRole.role_id)
            .where(UserRole.user_id.in_(user_ids))
            .order_by(UserRole.role_id)
        )
        roles: dict[UUID, list[UUID]] = {}
        for user_id, role_id in rows:
            roles.setdefault(user_id, []).append(role_id)
        return roles
