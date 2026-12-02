from collections.abc import AsyncGenerator
from contextlib import AsyncExitStack, asynccontextmanager
from dataclasses import dataclass

import httpx
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from verix.core.config import InfrastructureSettings
from verix.infrastructure.broker import Broker
from verix.infrastructure.database import create_database_engine


@dataclass(frozen=True, slots=True)
class Resources:
    engine: AsyncEngine
    sessions: async_sessionmaker[AsyncSession]
    redis: Redis
    broker: Broker
    http: httpx.AsyncClient


@asynccontextmanager
async def open_resources(settings: InfrastructureSettings) -> AsyncGenerator[Resources]:
    async with AsyncExitStack() as stack:
        engine = create_database_engine(settings)
        stack.push_async_callback(engine.dispose)
        redis = Redis(
            host=settings.redis_host,
            port=settings.redis_port,
            password=settings.redis_password.get_secret_value(),
            socket_connect_timeout=settings.dependency_timeout,
            socket_timeout=settings.dependency_timeout,
            max_connections=16,
        )
        stack.push_async_callback(redis.aclose)
        broker = Broker(settings)
        stack.push_async_callback(broker.aclose)
        http = await stack.enter_async_context(
            httpx.AsyncClient(
                timeout=httpx.Timeout(settings.http_timeout),
                limits=httpx.Limits(max_connections=20, max_keepalive_connections=10),
                follow_redirects=False,
                trust_env=False,
            )
        )
        yield Resources(
            engine, async_sessionmaker(engine, expire_on_commit=False), redis, broker, http
        )
