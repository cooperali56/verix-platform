from datetime import UTC, datetime
from enum import StrEnum
from uuid import UUID

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from verix.shared.database import Base, BusinessNumber, EntityID


class TaskStatus(StrEnum):
    QUEUED = "queued"
    RUNNING = "running"
    CANCEL_REQUESTED = "cancel_requested"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    CANCELLED = "cancelled"
    TIMED_OUT = "timed_out"


def now() -> datetime:
    return datetime.now(UTC)


class TaskSchedule(Base):
    __tablename__ = "task_schedules"
    __table_args__ = (
        CheckConstraint("interval_seconds BETWEEN 60 AND 2592000", name="interval_range"),
    )

    kind: Mapped[str] = mapped_column(String(64), primary_key=True)
    enabled: Mapped[bool]
    interval_seconds: Mapped[int]
    version: Mapped[int]
    next_run_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class TaskRun(Base):
    __tablename__ = "task_runs"
    __table_args__ = (
        UniqueConstraint("actor_id", "idempotency_key"),
        CheckConstraint("progress BETWEEN 0 AND 100", name="progress_range"),
        CheckConstraint(
            "status IN ('queued', 'running', 'cancel_requested', 'succeeded', 'failed', "
            "'cancelled', 'timed_out')",
            name="valid_status",
        ),
        Index("ix_task_runs_dispatch", "status", "dispatch_after", "available_at"),
        Index("ix_task_runs_schedule", "schedule_kind", "created_at"),
        Index("ix_task_runs_lease", "status", "lease_until"),
        Index("ix_task_runs_created", "created_at", "id"),
    )

    id: Mapped[EntityID]
    business_number: Mapped[BusinessNumber]
    kind: Mapped[str] = mapped_column(String(64))
    queue: Mapped[str] = mapped_column(String(32))
    status: Mapped[str] = mapped_column(String(20), default=TaskStatus.QUEUED)
    progress: Mapped[int] = mapped_column(default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, index=True)
    actor_id: Mapped[UUID | None]
    schedule_kind: Mapped[str | None] = mapped_column(ForeignKey("task_schedules.kind"))
    error_code: Mapped[str | None] = mapped_column(String(40))
    result: Mapped[dict[str, int | bool] | None] = mapped_column(JSONB)
    attempt_count: Mapped[int] = mapped_column(default=0)
    retry_baseline: Mapped[int] = mapped_column(default=0)
    cancel_requested_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    idempotency_key: Mapped[UUID | None]
    available_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    dispatch_after: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    lease_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class TaskAttempt(Base):
    __tablename__ = "task_attempts"

    task_id: Mapped[UUID] = mapped_column(ForeignKey("task_runs.id"), primary_key=True)
    number: Mapped[int] = mapped_column(primary_key=True)
    status: Mapped[str] = mapped_column(String(20))
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    error_code: Mapped[str | None] = mapped_column(String(40))
