from asyncio import sleep
from collections.abc import AsyncIterable, Awaitable, Callable
from contextlib import AbstractAsyncContextManager
from datetime import datetime, timedelta
from time import monotonic
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response
from fastapi.sse import EventSourceResponse
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from verix.core.http_auth import Token
from verix.modules.audit.public import (
    TASK_CANCEL,
    TASK_RETRY,
    TASK_SCHEDULE,
    TASK_SUBMIT,
    transaction_event,
)
from verix.shared.pagination import Page, PageQuery

from .models import TaskAttempt, TaskRun, TaskSchedule, TaskStatus, now
from .registry import TASKS, Result

type Action = Literal["read", "submit", "cancel", "retry", "schedule"]

ACTIVE = (TaskStatus.QUEUED, TaskStatus.RUNNING, TaskStatus.CANCEL_REQUESTED)


class TaskSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    business_number: str
    kind: str
    status: TaskStatus
    progress: int
    created_at: datetime
    updated_at: datetime
    actor_id: UUID | None
    schedule_kind: str | None
    error_code: str | None
    result: Result | None
    attempt_count: int
    cancel_requested_at: datetime | None


class AttemptSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    number: int
    status: TaskStatus
    started_at: datetime
    finished_at: datetime | None
    error_code: str | None


class TaskDetails(TaskSummary):
    attempts: list[AttemptSummary]


class TaskType(BaseModel):
    kind: str
    queue: str


class TaskSubmission(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: str = Field(max_length=64)


class ScheduleSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    kind: str
    enabled: bool
    interval_seconds: int
    version: int
    next_run_at: datetime | None


class ScheduleUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    enabled: bool = Field(strict=True)
    interval_seconds: int = Field(ge=60, le=2592000, strict=True)
    version: int = Field(ge=1, strict=True)


class QueueStatus(BaseModel):
    name: str
    pending: int


class ServicesStatus(BaseModel):
    worker: bool
    beat: bool
    broker: bool
    redis: bool
    queues: list[QueueStatus]


class TaskRevision(BaseModel):
    revision: str


async def get_run(db: AsyncSession, task_id: UUID, *, lock: bool = False) -> TaskRun:
    run = await db.get(TaskRun, task_id, with_for_update=lock)
    if run is None:
        raise HTTPException(404)
    return run


def task_router(
    sessions_for: Callable[[Request], async_sessionmaker[AsyncSession]],
    require: Callable[[Request, str, Action], Awaitable[None]],
    allowed: Callable[[Request, str], Awaitable[bool]],
    mutation: Callable[
        [Request, str, Action], AbstractAsyncContextManager[tuple[AsyncSession, UUID]]
    ],
    service_health: Callable[[Request], Awaitable[tuple[bool, bool, bool, bool]]],
) -> APIRouter:
    router = APIRouter(prefix="/tasks", tags=["tasks"])

    @router.get("/catalog")
    async def catalog(request: Request, token: Token) -> list[TaskType]:
        await require(request, token, "read")
        return [TaskType(kind=kind, queue=definition.queue) for kind, definition in TASKS.items()]

    @router.get("/schedules")
    async def schedules(request: Request, token: Token) -> list[ScheduleSummary]:
        await require(request, token, "read")
        async with sessions_for(request)() as db:
            rows = await db.scalars(select(TaskSchedule).order_by(TaskSchedule.kind))
            return [ScheduleSummary.model_validate(row) for row in rows]

    @router.put("/schedules/{kind}")
    async def update_schedule(
        request: Request, token: Token, kind: str, data: ScheduleUpdate
    ) -> ScheduleSummary:
        async with mutation(request, token, "schedule") as (db, actor):
            schedule = await db.get(TaskSchedule, kind, with_for_update=True)
            if schedule is None or kind not in TASKS:
                raise HTTPException(404)
            if schedule.version != data.version:
                raise HTTPException(409)
            previous = ScheduleSummary.model_validate(schedule)
            schedule.updated_at = now()
            if not data.enabled:
                schedule.next_run_at = None
            elif not schedule.enabled or data.interval_seconds != schedule.interval_seconds:
                schedule.next_run_at = schedule.updated_at + timedelta(
                    seconds=data.interval_seconds
                )
            schedule.enabled = data.enabled
            schedule.interval_seconds = data.interval_seconds
            schedule.version += 1
            transaction_event(
                db,
                TASK_SCHEDULE,
                actor_id=actor,
                before={
                    "kind": kind,
                    "enabled": previous.enabled,
                    "interval_seconds": previous.interval_seconds,
                },
                after={
                    "kind": kind,
                    "enabled": schedule.enabled,
                    "interval_seconds": schedule.interval_seconds,
                },
            )
            return ScheduleSummary.model_validate(schedule)

    @router.get("/status")
    async def services(request: Request, token: Token, response: Response) -> ServicesStatus:
        await require(request, token, "read")
        response.headers["Cache-Control"] = "no-store"
        async with sessions_for(request)() as db:
            counts = await db.execute(
                select(TaskRun.queue, func.count())
                .where(TaskRun.status.in_(ACTIVE))
                .group_by(TaskRun.queue)
            )
            by_queue = dict(counts.tuples().all())
        worker, beat, broker, redis = await service_health(request)
        return ServicesStatus(
            worker=worker,
            beat=beat,
            redis=redis,
            broker=broker,
            queues=[
                QueueStatus(name=name, pending=by_queue.get(name, 0))
                for name in sorted({definition.queue for definition in TASKS.values()})
            ],
        )

    async def authorize_stream(request: Request, token: Token) -> str:
        await require(request, token, "read")
        return token

    @router.get("/events", response_class=EventSourceResponse)
    async def events(
        request: Request, token: Annotated[str, Depends(authorize_stream)]
    ) -> AsyncIterable[TaskRevision]:
        previous: str | None = None
        heartbeat_at = 0.0
        while await allowed(request, token):
            async with sessions_for(request)() as db:
                run_revision = await db.scalar(select(func.max(TaskRun.updated_at)))
                schedule_revision = await db.scalar(select(func.max(TaskSchedule.updated_at)))
            revision = f"{run_revision}/{schedule_revision}"
            if previous != revision or monotonic() >= heartbeat_at:
                yield TaskRevision(revision=revision)
                previous = revision
                heartbeat_at = monotonic() + 10
            await sleep(2)

    @router.get("")
    async def list_tasks(
        request: Request,
        token: Token,
        page: Annotated[PageQuery, Depends()],
        status: TaskStatus | None = None,
        schedule_kind: Annotated[str | None, Field(max_length=64)] = None,
        business_number: Annotated[str | None, Field(max_length=23)] = None,
    ) -> Page[TaskSummary]:
        await require(request, token, "read")
        query = select(TaskRun)
        if business_number:
            query = query.where(TaskRun.business_number == business_number.strip().upper())
        if status is not None:
            query = query.where(TaskRun.status == status)
        if schedule_kind is not None:
            query = query.where(TaskRun.schedule_kind == schedule_kind)
        async with sessions_for(request)() as db:
            total = await db.scalar(select(func.count()).select_from(query.subquery()))
            rows = await db.scalars(
                query.order_by(TaskRun.created_at.desc(), TaskRun.id.desc())
                .offset(page.offset)
                .limit(page.limit)
            )
            return Page[TaskSummary](
                items=[TaskSummary.model_validate(row) for row in rows],
                total=total or 0,
                offset=page.offset,
                limit=page.limit,
            )

    @router.post("", status_code=202)
    async def submit(
        request: Request,
        token: Token,
        data: TaskSubmission,
        idempotency_key: Annotated[UUID | None, Header()] = None,
    ) -> TaskSummary:
        async with mutation(request, token, "submit") as (db, actor):
            definition = TASKS.get(data.kind)
            if definition is None:
                raise HTTPException(422)
            if idempotency_key is not None:
                prior = await db.scalar(
                    select(TaskRun).where(
                        TaskRun.actor_id == actor, TaskRun.idempotency_key == idempotency_key
                    )
                )
                if prior is not None:
                    if prior.kind != data.kind:
                        raise HTTPException(409)
                    return TaskSummary.model_validate(prior)
            run = TaskRun(
                kind=data.kind,
                queue=definition.queue,
                actor_id=actor,
                idempotency_key=idempotency_key,
            )
            db.add(run)
            await db.flush()
            transaction_event(
                db,
                TASK_SUBMIT,
                actor_id=actor,
                resource_id=run.id,
                after={"kind": run.kind, "status": run.status},
            )
            return TaskSummary.model_validate(run)

    @router.get("/{task_id}")
    async def details(request: Request, token: Token, task_id: UUID) -> TaskDetails:
        await require(request, token, "read")
        async with sessions_for(request)() as db:
            run = await get_run(db, task_id)
            attempts = await db.scalars(
                select(TaskAttempt)
                .where(TaskAttempt.task_id == task_id)
                .order_by(TaskAttempt.number.desc())
            )
            return TaskDetails(
                **TaskSummary.model_validate(run).model_dump(),
                attempts=[AttemptSummary.model_validate(attempt) for attempt in attempts],
            )

    @router.post("/{task_id}/cancel")
    async def cancel(request: Request, token: Token, task_id: UUID) -> TaskSummary:
        async with mutation(request, token, "cancel") as (db, actor):
            run = await get_run(db, task_id, lock=True)
            if run.status in (TaskStatus.CANCEL_REQUESTED, TaskStatus.CANCELLED):
                return TaskSummary.model_validate(run)
            if run.status not in ACTIVE:
                raise HTTPException(409)
            previous = run.status
            run.updated_at = run.cancel_requested_at = now()
            run.status = (
                TaskStatus.CANCELLED
                if previous == TaskStatus.QUEUED
                else TaskStatus.CANCEL_REQUESTED
            )
            transaction_event(
                db,
                TASK_CANCEL,
                actor_id=actor,
                resource_id=run.id,
                before={"status": previous},
                after={"status": run.status},
            )
            return TaskSummary.model_validate(run)

    @router.post("/{task_id}/retry")
    async def retry(request: Request, token: Token, task_id: UUID) -> TaskSummary:
        async with mutation(request, token, "retry") as (db, actor):
            run = await get_run(db, task_id, lock=True)
            if run.status not in (TaskStatus.FAILED, TaskStatus.TIMED_OUT, TaskStatus.CANCELLED):
                raise HTTPException(409)
            previous = run.status
            run.status = TaskStatus.QUEUED
            run.updated_at = run.available_at = run.dispatch_after = now()
            run.retry_baseline = run.attempt_count
            run.cancel_requested_at = run.error_code = run.lease_until = None
            transaction_event(
                db,
                TASK_RETRY,
                actor_id=actor,
                resource_id=run.id,
                before={"status": previous},
                after={"status": run.status},
            )
            return TaskSummary.model_validate(run)

    return router
