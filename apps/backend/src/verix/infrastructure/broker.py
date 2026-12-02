import asyncio

import aio_pika
import structlog
from aio_pika.abc import AbstractConnection
from aio_pika.exceptions import CONNECTION_EXCEPTIONS

from verix.core.config import InfrastructureSettings

log = structlog.stdlib.get_logger(__name__)


class BrokerUnavailable(Exception):
    """The broker rejected the connection or channel round trip."""


class Broker:
    """Own one AMQP connection and reopen it on demand after a disconnect."""

    def __init__(self, settings: InfrastructureSettings) -> None:
        self._settings = settings
        self._connection: AbstractConnection | None = None
        self._lock = asyncio.Lock()

    async def check(self) -> None:
        async with self._lock:
            connection = self._connection
            try:
                if connection is None or connection.is_closed:
                    connection = await aio_pika.connect(
                        host=self._settings.rabbitmq_host,
                        port=self._settings.rabbitmq_port,
                        login=self._settings.rabbitmq_user,
                        password=self._settings.rabbitmq_password.get_secret_value(),
                        virtualhost=self._settings.rabbitmq_vhost,
                        timeout=self._settings.dependency_timeout,
                    )
                    self._connection = connection
                async with connection.channel(publisher_confirms=False):
                    pass
            except asyncio.CancelledError:
                await self._discard(connection)
                raise
            except CONNECTION_EXCEPTIONS:
                await self._discard(connection)
                raise BrokerUnavailable from None

    async def _discard(self, connection: AbstractConnection | None) -> None:
        self._connection = None
        if connection is not None:
            try:
                async with asyncio.timeout(self._settings.dependency_timeout):
                    await connection.close()
            except (TimeoutError, *CONNECTION_EXCEPTIONS) as exc:
                log.warning("broker_close_incomplete", exception_type=type(exc).__name__)

    async def aclose(self) -> None:
        async with self._lock:
            await self._discard(self._connection)
