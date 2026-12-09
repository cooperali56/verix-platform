import asyncio
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from uuid import UUID

import structlog
from sqlalchemy import select, text
from sqlalchemy.exc import OperationalError, SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from verix.core.audit_context import context, request_context
from verix.core.config import InfrastructureSettings
from verix.infrastructure.health import check_dependencies
from verix.infrastructure.resources import Resources, open_resources
from verix.modules.audit.contracts import Outcome
from verix.modules.audit.public import TASK_FINISH, transaction_event
from verix.modules.tasks.models import TaskAttempt, TaskRun, TaskSchedule, TaskStatus
from verix.modules.tasks.registry import TASKS

from .ai_tasks import register_ai_tasks

register_ai_tasks()

log = structlog.stdlib.get_logger(__name__)
ACTIVE = (TaskStatus.RUNNING, TaskStatus.CANCEL_REQUESTED)
PENDING = (TaskStatus.QUEUED, *ACTIVE)
ATTEMPT_LIMIT = 3
LEASE_GRACE = 7
DISPATCH_LEASE = 15
DISPATCH_VISIBILITY = 60
DISPATCH_BATCH = 12
# Shared by Beat instances for this database. The lock releases automatically at commit.
SCHEDULER_LOCK = 852975411


@dataclass(frozen=True, slots=True)
class Dispatch:
    id: UUID
    kind: str
    queue: str
    lease_until: datetime


def _terminal_event(db: AsyncSession, run: TaskRun, status: TaskStatus) -> None:
    audit_context = context.set(request_context(run.id))
    try:
        transaction_event(
            db,
            TASK_FINISH,
            actor_id=run.actor_id,
            resource_id=run.id,
            outcome=Outcome.SUCCESS if status == TaskStatus.SUCCEEDED else Outcome.FAILURE,
            after={"kind": run.kind, "status": status, "count": run.attempt_count},
        )
    finally:
        context.reset(audit_context)


async def _finish(
    db: AsyncSession,
    run: TaskRun,
    status: TaskStatus,
    error: str | None = None,
    *,
    retry: bool = False,
) -> None:
    now = datetime.now(UTC)
    attempt = await db.get(TaskAttempt, (run.id, run.attempt_count))
    if attempt is None:
        raise RuntimeError("Task attempt missing")
    attempt.status = status
    attempt.finished_at = now
    attempt.error_code = error
    cycle_attempts = run.attempt_count - run.retry_baseline
    if retry and cycle_attempts < ATTEMPT_LIMIT:
        run.status = TaskStatus.QUEUED
        run.available_at = now + timedelta(seconds=2**cycle_attempts)
        run.dispatch_after = run.available_at
    else:
        run.status = status
        _terminal_event(db, run, status)
    run.updated_at = now
    run.error_code = error
    run.lease_until = None


async def _recover(db: AsyncSession, now: datetime) -> None:
    stale = await db.scalars(
        select(TaskRun)
        .where(TaskRun.status.in_(ACTIVE), TaskRun.lease_until <= now)
        .order_by(TaskRun.lease_until, TaskRun.id)
        .limit(DISPATCH_BATCH)
        .with_for_update(skip_locked=True)
    )
    for run in stale:
        if run.status == TaskStatus.CANCEL_REQUESTED:
            await _finish(db, run, TaskStatus.CANCELLED)
        else:
            await _finish(db, run, TaskStatus.FAILED, "worker_lost", retry=True)


async def _schedule(db: AsyncSession, now: datetime) -> None:
    schedules = await db.scalars(
        select(TaskSchedule)
        .where(TaskSchedule.enabled.is_(True), TaskSchedule.next_run_at <= now)
        .order_by(TaskSchedule.next_run_at)
        .with_for_update(skip_locked=True)
    )
    for schedule in schedules:
        definition = TASKS.get(schedule.kind)
        if definition is None:
            log.error("task_schedule_unknown", task_kind=schedule.kind)
            continue
        pending = await db.scalar(
            select(TaskRun.id)
            .where(TaskRun.schedule_kind == schedule.kind, TaskRun.status.in_(PENDING))
            .limit(1)
        )
        # Coalesce missed intervals and allow one outstanding run per schedule.
        schedule.next_run_at = now + timedelta(seconds=schedule.interval_seconds)
        schedule.updated_at = now
        if pending is None:
            db.add(
                TaskRun(
                    kind=schedule.kind,
                    queue=definition.queue,
                    schedule_kind=schedule.kind,
                    available_at=now,
                    dispatch_after=now,
                )
            )


async def dispatch_tick(resources: Resources) -> tuple[bool, list[Dispatch]]:
    async with resources.sessions.begin() as db:
        elected = await db.scalar(
            text("SELECT pg_try_advisory_xact_lock(:lock_id)"), {"lock_id": SCHEDULER_LOCK}
        )
        if not elected:
            return False, []
        now = datetime.now(UTC)
        await _recover(db, now)
        await _schedule(db, now)
        await db.flush()
        ready = await db.scalars(
            select(TaskRun)
            .where(
                TaskRun.status == TaskStatus.QUEUED,
                TaskRun.available_at <= now,
                TaskRun.dispatch_after <= now,
            )
            .order_by(TaskRun.dispatch_after, TaskRun.created_at, TaskRun.id)
            .limit(DISPATCH_BATCH)
            .with_for_update(skip_locked=True)
        )
        deliveries: list[Dispatch] = []
        for run in ready:
            if run.kind not in TASKS:
                run.status = TaskStatus.FAILED
                run.error_code = "unknown_task"
                run.updated_at = now
                continue
            run.dispatch_after = now + timedelta(seconds=DISPATCH_LEASE)
            deliveries.append(Dispatch(run.id, run.kind, run.queue, run.dispatch_after))
        return True, deliveries


async def confirm_dispatch(resources: Resources, published: list[Dispatch]) -> None:
    async with resources.sessions.begin() as db:
        for delivery in published:
            run = await db.get(TaskRun, delivery.id, with_for_update={"skip_locked": True})
            if (
                run is not None
                and run.status == TaskStatus.QUEUED
                and run.dispatch_after == delivery.lease_until
            ):
                run.dispatch_after = datetime.now(UTC) + timedelta(seconds=DISPATCH_VISIBILITY)


async def _claim(resources: Resources, task_id: UUID) -> tuple[int, int] | None:
    async with resources.sessions.begin() as db:
        run = await db.get(TaskRun, task_id, with_for_update={"skip_locked": True})
        now = datetime.now(UTC)
        if run is None or run.status != TaskStatus.QUEUED or run.available_at > now:
            return None
        definition = TASKS.get(run.kind)
        if definition is None:
            run.status = TaskStatus.FAILED
            run.error_code = "unknown_task"
            run.updated_at = now
            _terminal_event(db, run, TaskStatus.FAILED)
            return None
        run.attempt_count += 1
        run.status = TaskStatus.RUNNING
        run.updated_at = now
        run.error_code = None
        run.lease_until = now + timedelta(seconds=definition.timeout_seconds + LEASE_GRACE)
        db.add(
            TaskAttempt(
                task_id=run.id,
                number=run.attempt_count,
                status=TaskStatus.RUNNING,
                started_at=now,
            )
        )
        return run.attempt_count, definition.timeout_seconds


def _owns_attempt(run: TaskRun, attempt: int) -> bool:
    return (
        run.attempt_count == attempt
        and run.status in ACTIVE
        and run.lease_until is not None
        and run.lease_until > datetime.now(UTC)
    )


async def _batch(resources: Resources, task_id: UUID, attempt: int) -> bool:
    async with resources.sessions.begin() as db:
        run = await db.get(TaskRun, task_id, with_for_update=True)
        if run is None or not _owns_attempt(run, attempt):
            return True
        if run.status == TaskStatus.CANCEL_REQUESTED:
            await _finish(db, run, TaskStatus.CANCELLED)
            return True
        done, result = await TASKS[run.kind].handler(
            lambda: check_dependencies(resources, 3), db, run
        )
        run.result = result
        run.progress = 100 if done else min(run.progress + 1, 95)
        run.updated_at = datetime.now(UTC)
        if done:
            await _finish(db, run, TaskStatus.SUCCEEDED)
        return done


async def _record_error(
    resources: Resources,
    task_id: UUID,
    attempt: int,
    status: TaskStatus,
    code: str,
    *,
    retry: bool = False,
) -> None:
    async with resources.sessions.begin() as db:
        run = await db.get(TaskRun, task_id, with_for_update=True)
        if run is not None and _owns_attempt(run, attempt):
            if run.status == TaskStatus.CANCEL_REQUESTED:
                await _finish(db, run, TaskStatus.CANCELLED)
            else:
                await _finish(db, run, status, code, retry=retry)


async def execute_task(settings: InfrastructureSettings, task_id: UUID) -> None:
    try:
        async with open_resources(settings) as resources:
            claim = await _claim(resources, task_id)
            if claim is None:
                return
            attempt, timeout_seconds = claim
            try:
                async with asyncio.timeout(timeout_seconds):
                    while not await _batch(resources, task_id, attempt):
                        pass
            except TimeoutError:
                await _record_error(
                    resources, task_id, attempt, TaskStatus.TIMED_OUT, "task_timeout"
                )
            except OperationalError as exc:
                log.warning(
                    "task_dependency_failed",
                    task_id=str(task_id),
                    exception_type=type(exc).__name__,
                )
                await _record_error(
                    resources,
                    task_id,
                    attempt,
                    TaskStatus.FAILED,
                    "dependency_unavailable",
                    retry=True,
                )
            except Exception as exc:
                log.error(
                    "task_execution_failed", task_id=str(task_id), exception_type=type(exc).__name__
                )
                await _record_error(
                    resources, task_id, attempt, TaskStatus.FAILED, "execution_failed"
                )
    except SQLAlchemyError as exc:
        # PostgreSQL owns recovery if the claim or error transaction lost its connection.
        log.error("task_state_unavailable", task_id=str(task_id), exception_type=type(exc).__name__)
