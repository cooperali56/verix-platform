from datetime import datetime

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from .models import AuthSession, User


async def purge_expired_sessions(db: AsyncSession, cutoff: datetime, limit: int) -> int:
    expired = (
        select(AuthSession.id)
        .where(AuthSession.expires_at < cutoff)
        .order_by(AuthSession.expires_at, AuthSession.id)
        .limit(limit)
        .with_for_update()
    )
    removed = await db.scalars(
        delete(AuthSession).where(AuthSession.id.in_(expired)).returning(AuthSession.id)
    )
    return len(removed.all())


async def clear_expired_resets(db: AsyncSession, cutoff: datetime, limit: int) -> int:
    expired = (
        select(User.id)
        .where(User.reset_expires_at < cutoff, User.reset_digest.is_not(None))
        .order_by(User.reset_expires_at, User.id)
        .limit(limit)
        .with_for_update()
    )
    cleared = await db.scalars(
        update(User)
        .where(User.id.in_(expired))
        .values(reset_digest=None, reset_expires_at=None)
        .returning(User.id)
    )
    return len(cleared.all())
