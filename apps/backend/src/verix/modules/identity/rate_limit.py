from collections.abc import Awaitable, Callable
from hmac import digest

from redis.asyncio import Redis
from redis.exceptions import RedisError

ATTEMPT_WINDOW_SECONDS = 60
# Check both budgets atomically before reserving a slot for expensive password verification.
_RESERVE_ATTEMPT = """
for i, key in ipairs(KEYS) do
    if tonumber(redis.call('GET', key) or '0') >= tonumber(ARGV[i]) then
        return math.max(1, redis.call('TTL', key))
    end
end
for _, key in ipairs(KEYS) do
    if redis.call('INCR', key) == 1 then
        redis.call('EXPIRE', key, ARGV[3])
    end
end
return 0
"""


class LoginLimited(Exception):
    def __init__(self, retry_after: int) -> None:
        self.retry_after = retry_after


class LoginUnavailable(Exception):
    pass


class LoginLimiter:
    def __init__(self, redis: Redis, key: bytes, attempts: Callable[[], Awaitable[int]]) -> None:
        self._redis = redis
        self._key = key
        self._attempts = attempts

    async def reserve(self, username: str) -> None:
        account = digest(self._key, username.encode("ascii"), "sha256").hex()
        try:
            result: object = await self._redis.eval(
                _RESERVE_ATTEMPT,
                2,
                "identity:login:global",
                f"identity:login:{account}",
                120,
                await self._attempts(),
                ATTEMPT_WINDOW_SECONDS,
            )
        except RedisError as exc:
            raise LoginUnavailable from exc
        if not isinstance(result, int):
            raise LoginUnavailable
        if result > 0:
            raise LoginLimited(result)
