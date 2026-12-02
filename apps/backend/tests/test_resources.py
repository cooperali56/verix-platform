from asyncio import CancelledError
from unittest.mock import AsyncMock, MagicMock

import pytest
from redis.asyncio import Redis

from verix.core.config import Settings
from verix.infrastructure.broker import Broker, BrokerUnavailable
from verix.infrastructure.resources import open_resources


@pytest.mark.asyncio
async def test_lifespan_releases_resources_even_if_body_fails(
    config: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    redis_close = AsyncMock()
    broker_close = AsyncMock()
    monkeypatch.setattr(Redis, "aclose", redis_close)
    monkeypatch.setattr(Broker, "aclose", broker_close)

    resources = None
    original_pool = None
    with pytest.raises(RuntimeError, match="synthetic failure"):
        async with open_resources(config) as resources:
            original_pool = resources.engine.pool
            async with resources.sessions() as first, resources.sessions() as second:
                assert first is not second
            assert not resources.http.is_closed
            raise RuntimeError("synthetic failure")

    assert resources is not None
    assert resources.http.is_closed
    assert resources.engine.pool is not original_pool
    redis_close.assert_awaited_once()
    broker_close.assert_awaited_once()


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("failure", "expected"), [(RuntimeError, BrokerUnavailable), (CancelledError, CancelledError)]
)
async def test_broker_discards_stale_connection_and_reconnects(
    config: Settings,
    monkeypatch: pytest.MonkeyPatch,
    failure: type[BaseException],
    expected: type[BaseException],
) -> None:
    stale = MagicMock(is_closed=False, close=AsyncMock())
    opening = MagicMock()
    opening.__aenter__.side_effect = failure
    stale.channel.side_effect = [MagicMock(), opening]
    fresh = MagicMock(is_closed=False, close=AsyncMock())
    connect = AsyncMock(side_effect=[stale, fresh])
    monkeypatch.setattr("verix.infrastructure.broker.aio_pika.connect", connect)

    broker = Broker(config)
    await broker.check()
    with pytest.raises(expected):
        await broker.check()
    stale.close.assert_awaited_once()
    await broker.check()
    assert connect.await_count == 2
    await broker.aclose()
    fresh.close.assert_awaited_once()
