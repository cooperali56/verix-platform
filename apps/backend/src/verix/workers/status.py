from typing import Literal

import structlog
from redis import Redis
from redis.backoff import NoBackoff
from redis.exceptions import RedisError
from redis.retry import Retry

from verix.core.config import InfrastructureSettings

log = structlog.stdlib.get_logger(__name__)


class Heartbeat:
    def __init__(
        self, settings: InfrastructureSettings, service: Literal["worker", "beat"]
    ) -> None:
        self._redis = Redis(
            host=settings.redis_host,
            port=settings.redis_port,
            password=settings.redis_password.get_secret_value(),
            socket_connect_timeout=1,
            socket_timeout=1,
            retry=Retry(NoBackoff(), 0),
        )
        self._key = f"verix:tasks:{service}"
        self._unavailable = False

    def record(self) -> None:
        try:
            self._redis.set(self._key, "1", ex=15)
        except RedisError as exc:
            if not self._unavailable:
                log.warning("task_heartbeat_failed", exception_type=type(exc).__name__)
            self._unavailable = True
        else:
            self._unavailable = False
