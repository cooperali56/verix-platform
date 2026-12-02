from collections.abc import Awaitable, Callable
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from verix.modules.audit.public import purge_expired
from verix.modules.identity.public import clear_expired_resets, purge_expired_sessions

from .models import TaskRun, now

type Result = dict[str, int | bool]
type HealthCheck = Callable[[], Awaitable[tuple[bool, bool, bool]]]
type Handler = Callable[[HealthCheck, AsyncSession, TaskRun], Awaitable[tuple[bool, Result]]]
BATCH_SIZE = 200


@dataclass(frozen=True, slots=True)
class Definition:
    queue: str
    timeout_seconds: int
    handler: Handler


TASKS: dict[str, Definition] = {}


def register(kind: str, queue: str, timeout_seconds: int, handler: Handler) -> None:
    if kind in TASKS:
        raise ValueError("Duplicate task registration")
    TASKS[kind] = Definition(queue, timeout_seconds, handler)


def batch(run: TaskRun, removed: int) -> tuple[bool, Result]:
    return removed < BATCH_SIZE, {"removed": int((run.result or {}).get("removed", 0)) + removed}


async def sessions(_check: HealthCheck, db: AsyncSession, run: TaskRun) -> tuple[bool, Result]:
    return batch(run, await purge_expired_sessions(db, now(), BATCH_SIZE))


async def resets(_check: HealthCheck, db: AsyncSession, run: TaskRun) -> tuple[bool, Result]:
    return batch(run, await clear_expired_resets(db, now(), BATCH_SIZE))


async def audit(_check: HealthCheck, db: AsyncSession, run: TaskRun) -> tuple[bool, Result]:
    return batch(run, await purge_expired(db))


async def health(check: HealthCheck, _db: AsyncSession, _run: TaskRun) -> tuple[bool, Result]:
    postgres, redis, rabbitmq = await check()
    return True, {"postgres": postgres, "redis": redis, "rabbitmq": rabbitmq}


register("maintenance.sessions", "maintenance", 20, sessions)
register("maintenance.password_resets", "maintenance", 20, resets)
register("maintenance.audit_retention", "maintenance", 20, audit)
register("maintenance.health", "health", 10, health)
