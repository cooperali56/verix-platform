from asyncio import sleep, timeout
from collections.abc import Mapping
from datetime import UTC, datetime
from uuid import UUID, uuid4

import structlog
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from verix.core.audit_context import current_context

from .contracts import EventType, Outcome, Snapshot, SnapshotValue
from .models import AuditEvent

log = structlog.stdlib.get_logger(__name__)
_SENSITIVE = ("password", "token", "cookie", "apikey", "secret", "authorization", "signingkey")
# These fields contain free-form text and can accidentally contain credentials.
_FREE_TEXT = frozenset({"name", "display_name", "platform_name"})


def _sanitize(event: EventType, fields: Mapping[str, SnapshotValue] | None) -> Snapshot:
    sanitized: Snapshot = {}
    for key, value in (fields or {}).items():
        if key not in event.fields:
            continue
        normalized = "".join(char for char in key.lower() if char.isalnum())
        if any(term in normalized for term in _SENSITIVE) or (key in _FREE_TEXT and value):
            sanitized[key] = "[REDACTED]"
        else:
            sanitized[key] = value
    return sanitized


def transaction_event(
    db: AsyncSession,
    event: EventType,
    *,
    actor_id: UUID | None = None,
    resource_id: UUID | int | None = None,
    before: Mapping[str, SnapshotValue] | None = None,
    after: Mapping[str, SnapshotValue] | None = None,
    outcome: Outcome = Outcome.SUCCESS,
    status_code: int | None = None,
) -> None:
    request = current_context()
    db.add(
        AuditEvent(
            id=uuid4(),
            occurred_at=datetime.now(UTC),
            request_id=request.request_id,
            source_ip=request.source_ip,
            actor_id=actor_id or request.actor_id,
            action=event.code,
            module=event.module,
            category=event.category,
            resource=event.resource,
            resource_id=str(resource_id) if resource_id else None,
            outcome=outcome,
            status_code=status_code,
            before=_sanitize(event, before),
            after=_sanitize(event, after),
        )
    )
    request.handled = True


class AuditUnavailable(Exception):
    pass


async def independent_event(
    sessions: async_sessionmaker[AsyncSession],
    event: EventType,
    outcome: Outcome,
    *,
    status_code: int,
    resource_id: UUID | None,
) -> None:
    request = current_context()
    event_id = uuid4()
    values: dict[str, object] = {
        "id": event_id,
        "action": event.code,
        "module": event.module,
        "category": event.category,
        "resource": event.resource,
        "resource_id": str(resource_id) if resource_id else None,
        "occurred_at": datetime.now(UTC),
        "request_id": request.request_id,
        "source_ip": request.source_ip,
        "actor_id": request.actor_id,
        "status_code": status_code,
        "outcome": outcome,
        "before": {},
        "after": {},
    }
    for attempt in range(2):
        try:
            async with timeout(2), sessions.begin() as db:
                # Reusing the ID makes retry safe if the first commit completed before disconnect.
                if await db.get(AuditEvent, event_id) is None:
                    db.add(AuditEvent(**values))
            return
        except (SQLAlchemyError, TimeoutError):
            if attempt == 0:
                await sleep(0.05)
    log.critical(
        "audit_write_failed",
        event_id=str(event_id),
        action=event.code,
        outcome=outcome,
        status_code=status_code,
        request_id=str(request.request_id),
        actor_id=str(request.actor_id) if request.actor_id else None,
        resource_id=str(resource_id) if resource_id else None,
    )
    raise AuditUnavailable
