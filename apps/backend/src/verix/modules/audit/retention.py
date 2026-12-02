from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from .registry import AUDIT_PURGE
from .service import transaction_event


async def purge_expired(db: AsyncSession) -> int:
    count = int(await db.scalar(text("SELECT public.verix_purge_audit_batch()")) or 0)
    if count:
        transaction_event(db, AUDIT_PURGE, after={"count": count})
    return count
