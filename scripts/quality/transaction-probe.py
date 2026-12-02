"""Exercise transaction and event semantics against disposable CI PostgreSQL."""

from asyncio import Event as Signal
from asyncio import create_task, gather, timeout
from dataclasses import dataclass
from uuid import UUID, uuid4

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from verix.core.config import Settings
from verix.infrastructure.resources import open_resources
from verix.modules.audit.models import AuditEvent
from verix.modules.audit.public import ROLE_CREATE, transaction_event
from verix.modules.identity.models import Role
from verix.shared.events import Event, EventDispatcher, EventType, PendingEvents, run_with_events


@dataclass(frozen=True)
class Payload:
    role_id: UUID


class ExpectedFailure(Exception):
    pass


async def main() -> None:
    async with open_resources(Settings.model_validate({})) as resources:
        sessions = resources.sessions
        dispatcher = EventDispatcher(
            {"identity": (), "audit": ("identity",), "tasks": ("identity",)}
        )
        event_type = EventType("identity", "probe_role_created", 1, Payload)
        dispatcher.register(event_type)
        delivered: list[tuple[str, UUID]] = []
        failure_at: str | None = None

        async def before(event: Event[Payload], db: AsyncSession) -> None:
            delivered.append(("before", event.id))
            transaction_event(db, ROLE_CREATE, resource_id=event.payload.role_id)
            await db.flush()
            if failure_at == "before":
                raise ExpectedFailure

        async def after(event: Event[Payload]) -> None:
            async with sessions() as db:
                assert await db.get(Role, event.payload.role_id) is not None
            delivered.append(("after", event.id))
            if failure_at == "after":
                raise ExpectedFailure

        async def next_after(event: Event[Payload]) -> None:
            delivered.append(("next_after", event.id))

        dispatcher.subscribe_before(event_type, "audit", before)
        dispatcher.subscribe_after(event_type, "audit", after)
        dispatcher.subscribe_after(event_type, "tasks", next_after)

        async def attempt(mode: str | None) -> tuple[UUID, UUID]:
            nonlocal failure_at
            failure_at = mode
            role_id, event_id = uuid4(), uuid4()
            correlation_id = uuid4()
            delivered.clear()

            async def operation(db: AsyncSession, pending: PendingEvents) -> UUID:
                db.add(Role(id=role_id, name=f"transaction probe {role_id}", builtin=False))
                await db.flush()
                for _ in range(2):
                    pending.add(
                        event_type,
                        Payload(role_id),
                        correlation_id=correlation_id,
                        event_id=event_id,
                    )
                if mode == "flush":
                    raise ExpectedFailure
                return role_id

            try:
                value, failures = await run_with_events(sessions, dispatcher, operation)
            except ExpectedFailure:
                assert mode in {"flush", "before"}
                assert delivered == ([("before", event_id)] if mode == "before" else [])
            else:
                assert mode in {None, "after"}
                assert value == role_id
                assert delivered == [(p, event_id) for p in ("before", "after", "next_after")]
                assert [(f.event_id, f.subscriber) for f in failures] == (
                    [(event_id, "audit")] if mode == "after" else []
                )
            async with sessions() as db:
                committed = mode in {None, "after"}
                assert (await db.get(Role, role_id) is not None) == committed
                recorded = await db.scalar(
                    select(AuditEvent.id).where(AuditEvent.resource_id == str(role_id))
                )
                assert (recorded is not None) == committed
            return role_id, event_id

        for mode in (None, "before", "flush", "after"):
            await attempt(mode)

        inserted = Signal()
        checked = Signal()
        isolated_id = uuid4()

        async def writer() -> None:
            async with sessions.begin() as db:
                db.add(Role(id=isolated_id, name=f"isolation probe {isolated_id}", builtin=False))
                await db.flush()
                inserted.set()
                await checked.wait()

        async def reader() -> None:
            await inserted.wait()
            async with sessions() as db:
                assert await db.get(Role, isolated_id) is None
            checked.set()

        async with timeout(10):
            await gather(writer(), reader())
        async with sessions() as db:
            assert await db.get(Role, isolated_id) is not None

        cancelled_id = uuid4()
        started = Signal()

        async def cancellable(db: AsyncSession, pending: PendingEvents) -> None:
            db.add(Role(id=cancelled_id, name=f"cancel probe {cancelled_id}", builtin=False))
            await db.flush()
            pending.add(event_type, Payload(cancelled_id), correlation_id=uuid4())
            started.set()
            await Signal().wait()

        delivered.clear()
        cancelled = create_task(run_with_events(sessions, dispatcher, cancellable))
        async with timeout(10):
            await started.wait()
        cancelled.cancel()
        await gather(cancelled, return_exceptions=True)
        assert cancelled.cancelled()
        async with sessions() as db:
            assert await db.scalar(text("SELECT 1")) == 1
            assert await db.get(Role, cancelled_id) is None
        assert delivered == []
        print("Transaction probe passed: commit, rollback, flush, cancellation, isolation, events.")


if __name__ == "__main__":
    from asyncio import run

    run(main())
