import asyncio
from collections.abc import Awaitable, Callable
from typing import Protocol

from redis.exceptions import RedisError
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from verix.infrastructure.broker import Broker, BrokerUnavailable
from verix.infrastructure.resources import Resources


class _RedisProbe(Protocol):
    def ping(self) -> Awaitable[bool]: ...


async def _ping_redis(client: _RedisProbe) -> None:
    if not await client.ping():
        raise RedisError("Unexpected PING response")


async def _available(operation: Callable[[], Awaitable[object]], budget_seconds: int) -> bool:
    try:
        async with asyncio.timeout(budget_seconds):
            await operation()
    except (TimeoutError, OSError, SQLAlchemyError, RedisError, BrokerUnavailable):
        return False
    return True


async def check_broker(broker: Broker, budget_seconds: int) -> bool:
    return await _available(broker.check, budget_seconds)


async def check_dependencies(resources: Resources, budget_seconds: int) -> tuple[bool, bool, bool]:
    async def postgres() -> None:
        async with resources.engine.connect() as connection:
            await connection.execute(text("SELECT 1"))

    postgres_ok, redis_ok, broker_ok = await asyncio.gather(
        _available(postgres, budget_seconds),
        _available(lambda: _ping_redis(resources.redis), budget_seconds),
        check_broker(resources.broker, budget_seconds),
    )
    return postgres_ok, redis_ok, broker_ok
