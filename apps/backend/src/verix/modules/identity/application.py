from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Protocol
from uuid import UUID, uuid4

import structlog
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from verix.core.audit_context import identify_actor
from verix.modules.audit.contracts import Outcome
from verix.modules.audit.public import LOGIN, LOGOUT, REFRESH, REFRESH_REPLAY, transaction_event

from .authorization import Access, access_for
from .models import AuthSession, LoginRecord, RefreshToken, User
from .rate_limit import LoginLimiter
from .tokens import SESSION_LIFETIME, AccessTokens, new_refresh_token, refresh_digest

log = structlog.stdlib.get_logger(__name__)


@dataclass(frozen=True, slots=True)
class Principal:
    id: UUID
    username: str
    access: Access
    session_id: UUID


@dataclass(frozen=True, slots=True)
class SessionGrant:
    access_token: str = field(repr=False)
    refresh_token: str = field(repr=False)
    expires_at: datetime
    user: Principal


class PasswordVerifier(Protocol):
    async def verify(self, password: str, stored_hash: str | None) -> tuple[bool, str | None]: ...


class Identity:
    def __init__(
        self,
        sessions: async_sessionmaker[AsyncSession],
        tokens: AccessTokens,
        passwords: PasswordVerifier,
        limiter: LoginLimiter,
    ) -> None:
        self._sessions = sessions
        self._tokens = tokens
        self._passwords = passwords
        self._limiter = limiter

    async def login(self, username: str, password: str, previous: str) -> SessionGrant | None:
        await self._limiter.reserve(username)
        async with self._sessions() as db:
            user = await db.scalar(select(User).where(User.username == username))
        if user is not None:
            identify_actor(user.id)
        password_hash = user.password_hash if user else None
        valid, upgraded = await self._passwords.verify(password, password_hash)
        if not valid or not user or not user.enabled:
            if user is not None:
                async with self._sessions.begin() as db:
                    if await db.get(User, user.id, with_for_update=True):
                        db.add(
                            LoginRecord(
                                id=uuid4(),
                                user_id=user.id,
                                occurred_at=datetime.now(UTC),
                                success=False,
                            )
                        )
            return None
        return await self._start_session(user.id, previous, (password_hash, upgraded))

    async def start_session_for_verified_identity(
        self, user_id: UUID, previous: str
    ) -> SessionGrant | None:
        """Issue a session after a trusted provider resolves a verified subject to a local user."""
        return await self._start_session(user_id, previous)

    async def _start_session(
        self,
        user_id: UUID,
        previous: str,
        password_check: tuple[str | None, str | None] | None = None,
    ) -> SessionGrant | None:
        async with self._sessions.begin() as db:
            user = await db.get(User, user_id, with_for_update=True)
            if not user or not user.enabled:
                return None
            if password_check:
                original, upgraded = password_check
                if user.password_hash != original:
                    return None
                if upgraded:
                    user.password_hash = upgraded
            old_session = await self._lock_session(db, refresh_digest(previous))
            now = datetime.now(UTC)
            if old_session and old_session.revoked_at is None:
                old_session.revoked_at = now
            session = AuthSession(
                id=uuid4(), user_id=user.id, created_at=now, expires_at=now + SESSION_LIFETIME
            )
            db.add(session)
            db.add(LoginRecord(id=uuid4(), user_id=user.id, occurred_at=now, success=True))
            await db.flush()
            grant = await self._issue(db, session, user, now)
            transaction_event(db, LOGIN, actor_id=user.id, resource_id=user.id)
        log.info("identity_session_started", user_id=str(user_id))
        return grant

    async def current_user(self, token: str, db: AsyncSession | None = None) -> Principal | None:
        claims = self._tokens.read(token)
        if claims is None:
            return None
        if db is not None:
            return await self._principal_for_session(db, *claims)
        async with self._sessions() as session:
            return await self._principal_for_session(session, *claims)

    async def _principal_for_session(
        self, db: AsyncSession, user_id: UUID, session_id: UUID
    ) -> Principal | None:
        user = await db.scalar(
            select(User)
            .join(AuthSession, AuthSession.user_id == User.id)
            .where(
                User.id == user_id,
                User.enabled.is_(True),
                AuthSession.id == session_id,
                AuthSession.revoked_at.is_(None),
                or_(
                    User.sessions_valid_after.is_(None),
                    AuthSession.created_at > User.sessions_valid_after,
                ),
                AuthSession.expires_at > datetime.now(UTC),
            )
        )
        if user is None:
            return None
        identify_actor(user.id)
        return await self._principal(db, user, session_id)

    async def _principal(self, db: AsyncSession, user: User, session_id: UUID) -> Principal:
        return Principal(user.id, user.username, await access_for(db, user.id), session_id)

    async def refresh(self, raw_token: str) -> SessionGrant | None:
        digest = refresh_digest(raw_token)
        if digest is None:
            return None
        async with self._sessions.begin() as db:
            user_id = await db.scalar(
                select(AuthSession.user_id)
                .join(RefreshToken, RefreshToken.session_id == AuthSession.id)
                .where(RefreshToken.digest == digest)
            )
            if user_id is None:
                return None
            identify_actor(user_id)
            # Lock the user before its sessions, matching account deletion and local login.
            user = await db.get(User, user_id, with_for_update=True)
            session = await self._lock_session(db, digest)
            now = datetime.now(UTC)
            if not session or session.revoked_at or session.expires_at <= now:
                return None
            # Read the token after locking its parent session so prior rotations are visible.
            token = await db.get(RefreshToken, digest)
            if token is None:
                return None
            if token.used_at is not None:
                session.revoked_at = now
                transaction_event(
                    db,
                    REFRESH_REPLAY,
                    actor_id=user_id,
                    resource_id=session.id,
                    outcome=Outcome.DENIED,
                    status_code=401,
                )
                log.warning("identity_refresh_replay", session_id=str(session.id))
                return None
            if (
                not user
                or not user.enabled
                or (
                    user.sessions_valid_after is not None
                    and session.created_at <= user.sessions_valid_after
                )
            ):
                session.revoked_at = now
                return None
            token.used_at = now
            grant = await self._issue(db, session, user, now)
            transaction_event(db, REFRESH, actor_id=user.id, resource_id=session.id)
            return grant

    async def logout(self, raw_token: str) -> None:
        async with self._sessions.begin() as db:
            session = await self._lock_session(db, refresh_digest(raw_token))
            if session and session.revoked_at is None:
                session.revoked_at = datetime.now(UTC)
                transaction_event(db, LOGOUT, actor_id=session.user_id, resource_id=session.id)
                log.info("identity_session_ended", user_id=str(session.user_id))

    async def _lock_session(self, db: AsyncSession, digest: str | None) -> AuthSession | None:
        if digest is None:
            return None
        return await db.scalar(
            select(AuthSession)
            .join(RefreshToken, RefreshToken.session_id == AuthSession.id)
            .where(RefreshToken.digest == digest)
            .with_for_update(of=AuthSession)
        )

    async def _issue(
        self, db: AsyncSession, session: AuthSession, user: User, now: datetime
    ) -> SessionGrant:
        refresh = new_refresh_token()
        db.add(RefreshToken(digest=refresh_digest(refresh), session_id=session.id, issued_at=now))
        return SessionGrant(
            self._tokens.issue(session.user_id, session.id, now, session.expires_at),
            refresh,
            session.expires_at,
            await self._principal(db, user, session.id),
        )
