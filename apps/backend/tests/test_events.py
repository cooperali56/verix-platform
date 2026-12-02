from dataclasses import dataclass
from uuid import uuid4

from pytest import raises

from verix.shared.events import Event, EventDispatcher, EventType, PendingEvents


@dataclass(frozen=True)
class Payload:
    value: int


async def handle(_event: Event[Payload]) -> None:
    pass


def test_event_registration_and_subscription_conflicts() -> None:
    dispatcher = EventDispatcher({"owner": (), "consumer": ("owner",), "unrelated": ()})
    event = EventType("owner", "changed", 1, Payload)
    with raises(ValueError, match="Unregistered"):
        dispatcher.subscribe_after(event, "consumer", handle)
    dispatcher.register(event)
    with raises(ValueError, match="Duplicate event type"):
        dispatcher.register(event)
    with raises(ValueError, match="direct dependency"):
        dispatcher.subscribe_after(event, "unrelated", handle)
    dispatcher.subscribe_after(event, "consumer", handle)
    with raises(ValueError, match="Duplicate event subscription"):
        dispatcher.subscribe_after(event, "consumer", handle)


def test_event_id_is_scoped_to_one_operation() -> None:
    dispatcher = EventDispatcher({"owner": ()})
    event = EventType("owner", "changed", 1, Payload)
    dispatcher.register(event)
    correlation_id = uuid4()
    pending = PendingEvents(dispatcher)
    event_id = pending.add(event, Payload(1), correlation_id=correlation_id)
    assert (
        pending.add(event, Payload(1), correlation_id=correlation_id, event_id=event_id) == event_id
    )
    with raises(ValueError, match="different event data"):
        pending.add(event, Payload(2), correlation_id=correlation_id, event_id=event_id)
    assert (
        PendingEvents(dispatcher).add(
            event, Payload(2), correlation_id=correlation_id, event_id=event_id
        )
        == event_id
    )
