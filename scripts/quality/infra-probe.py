"""Exercise disposable CI volumes through the actual service protocols."""

import asyncio
import sys

import aio_pika
from sqlalchemy import text

from verix.core.config import Settings
from verix.infrastructure.resources import open_resources

KEY = "verix-ci-probe"


async def verify(phase: str) -> None:
    config = Settings.model_validate({})
    async with (
        open_resources(config) as resources,
        await aio_pika.connect(
            host=config.rabbitmq_host,
            port=config.rabbitmq_port,
            login=config.rabbitmq_user,
            password=config.rabbitmq_password.get_secret_value(),
            virtualhost=config.rabbitmq_vhost,
            timeout=10,
        ) as broker,
        broker.channel(publisher_confirms=True, on_return_raises=True) as channel,
    ):
        queue = await channel.declare_queue(KEY, durable=True)
        if phase == "write":
            async with resources.sessions.begin() as session:
                await session.execute(text("CREATE TABLE verix_ci_probe (value text NOT NULL)"))
                await session.execute(
                    text("INSERT INTO verix_ci_probe (value) VALUES (:value)"),
                    {"value": KEY},
                )
            assert await resources.redis.set(KEY, KEY)
            await channel.default_exchange.publish(
                aio_pika.Message(KEY.encode(), delivery_mode=aio_pika.DeliveryMode.PERSISTENT),
                routing_key=queue.name,
                mandatory=True,
                timeout=10,
            )
        else:
            async with resources.sessions.begin() as session:
                assert (
                    await session.execute(text("SELECT value FROM verix_ci_probe"))
                ).scalar_one() == KEY
                await session.execute(text("DROP TABLE verix_ci_probe"))
            assert await resources.redis.get(KEY) == KEY.encode()
            await resources.redis.delete(KEY)
            message = await queue.get(timeout=10, fail=True)
            assert message is not None
            async with message.process():
                assert message.body == KEY.encode()
            await queue.delete()

    print(f"PostgreSQL, Redis and RabbitMQ probe passed ({phase}).")


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in {"write", "read"}:
        raise SystemExit("Expected write or read")
    asyncio.run(verify(sys.argv[1]))
