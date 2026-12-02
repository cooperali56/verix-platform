"""Typed, process-local events for explicitly assembled module workflows."""

from collections.abc import Awaitable, Callable, Mapping, Sequence
from dataclasses import dataclass
from enum import StrEnum
from uuid import UUID, uuid4

import structlog
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

log = structlog.stdlib.get_logger(__name__)


class Phase(StrEnum):
    BEFORE_COMMIT = "before_commit"
    AFTER_COMMIT = "after_commit"


@dataclass(frozen=True, slots=True)
class Event[T]:
    id: UUID
    correlation_id: UUID
    payload: T


@dataclass(frozen=True, slots=True)
class EventType[T]:
    owner: str
    name: str
    version: int
    payload_type: type[T]

    @property
    def key(self) -> tuple[str, str, int]:
        return self.owner, self.name, self.version


type EventKey = tuple[str, str, int]
type Handler = Callable[[Event[object], AsyncSession | None], Awaitable[None]]


@dataclass(frozen=True, slots=True)
class DeliveryFailure:
    event_id: UUID
    subscriber: str


class EventDispatcher:
    def __init__(self, dependencies: Mapping[str, Sequence[str]]) -> None:
        self._dependencies = {owner: frozenset(deps) for owner, deps in dependencies.items()}
        self._types: dict[EventKey, EventType[object]] = {}
        self._handlers: dict[tuple[EventKey, Phase], dict[str, Handler]] = {}

    def register[T](self, event_type: EventType[T]) -> None:
        if event_type.owner not in self._dependencies or event_type.version < 1:
            raise ValueError("Event requires a registered owner and a positive version")
        if event_type.key in self._types:
            raise ValueError("Duplicate event type")
        self._types[event_type.key] = EventType(*event_type.key, event_type.payload_type)

    def _subscribe[T](
        self,
        event_type: EventType[T],
        subscriber: str,
        phase: Phase,
        handler: Handler,
    ) -> None:
        self.check_type(event_type)
        if subscriber not in self._dependencies or (
            subscriber != event_type.owner
            and event_type.owner not in self._dependencies[subscriber]
        ):
            raise ValueError("Subscriber must declare a direct dependency on the event owner")
        handlers = self._handlers.setdefault((event_type.key, phase), {})
        if subscriber in handlers:
            raise ValueError("Duplicate event subscription")
        handlers[subscriber] = handler

    def subscribe_before[T](
        self,
        event_type: EventType[T],
        subscriber: str,
        handler: Callable[[Event[T], AsyncSession], Awaitable[None]],
    ) -> None:
        async def invoke(event: Event[object], db: AsyncSession | None) -> None:
            assert db is not None
            await handler(self._typed(event_type, event), db)

        self._subscribe(event_type, subscriber, Phase.BEFORE_COMMIT, invoke)

    def subscribe_after[T](
        self,
        event_type: EventType[T],
        subscriber: str,
        handler: Callable[[Event[T]], Awaitable[None]],
    ) -> None:
        async def invoke(event: Event[object], _db: AsyncSession | None) -> None:
            await handler(self._typed(event_type, event))

        self._subscribe(event_type, subscriber, Phase.AFTER_COMMIT, invoke)

    @staticmethod
    def _typed[T](event_type: EventType[T], event: Event[object]) -> Event[T]:
        if not isinstance(event.payload, event_type.payload_type):
            raise TypeError("Unexpected event payload type")
        return Event(event.id, event.correlation_id, event.payload)

    def check_type[T](self, event_type: EventType[T]) -> None:
        registered = self._types.get(event_type.key)
        if registered is None or registered.payload_type is not event_type.payload_type:
            raise ValueError("Unregistered event type")

    async def dispatch(
        self, key: EventKey, event: Event[object], phase: Phase, db: AsyncSession | None = None
    ) -> list[DeliveryFailure]:
        failures: list[DeliveryFailure] = []
        for subscriber, handler in self._handlers.get((key, phase), {}).items():
            try:
                await handler(event, db)
            except Exception as exc:
                log.warning(
                    "module_event_handler_failed",
                    event_type=key,
                    event_id=str(event.id),
                    correlation_id=str(event.correlation_id),
                    subscriber=subscriber,
                    phase=phase,
                    exception_type=type(exc).__name__,
                )
                if phase is Phase.BEFORE_COMMIT:
                    raise
                failures.append(DeliveryFailure(event.id, subscriber))
        return failures


class PendingEvents:
    def __init__(self, dispatcher: EventDispatcher) -> None:
        self._dispatcher = dispatcher
        self._events: dict[UUID, tuple[EventKey, Event[object]]] = {}
        self._closed = False

    def add[T](
        self,
        event_type: EventType[T],
        payload: T,
        *,
        correlation_id: UUID,
        event_id: UUID | None = None,
    ) -> UUID:
        if self._closed:
            raise RuntimeError("Event collection has ended")
        self._dispatcher.check_type(event_type)
        if not isinstance(payload, event_type.payload_type):
            raise TypeError("Unexpected event payload type")
        event_id = event_id or uuid4()
        entry = (event_type.key, Event[object](event_id, correlation_id, payload))
        if self._events.setdefault(event_id, entry) != entry:
            raise ValueError("An event ID cannot identify different event data")
        return event_id

    async def dispatch(
        self, phase: Phase, db: AsyncSession | None = None
    ) -> tuple[DeliveryFailure, ...]:
        self._closed = True
        failures: list[DeliveryFailure] = []
        for key, event in self._events.values():
            failures.extend(await self._dispatcher.dispatch(key, event, phase, db))
        return tuple(failures)


async def run_with_events[T](
    sessions: async_sessionmaker[AsyncSession],
    dispatcher: EventDispatcher,
    operation: Callable[[AsyncSession, PendingEvents], Awaitable[T]],
) -> tuple[T, tuple[DeliveryFailure, ...]]:
    """Own one transaction. Report post-commit failures separately from the result."""
    events = PendingEvents(dispatcher)
    async with sessions.begin() as db:
        result = await operation(db, events)
        await events.dispatch(Phase.BEFORE_COMMIT, db)
    return result, await events.dispatch(Phase.AFTER_COMMIT)
