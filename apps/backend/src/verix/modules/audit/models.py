from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, Index, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from verix.shared.database import Base

from .contracts import Snapshot


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id: Mapped[UUID] = mapped_column(primary_key=True)
    actor_id: Mapped[UUID | None] = mapped_column(index=True)
    action: Mapped[str] = mapped_column(String(64), index=True)
    module: Mapped[str] = mapped_column(String(32), index=True)
    category: Mapped[str] = mapped_column(String(16), index=True)
    resource: Mapped[str] = mapped_column(String(32))
    resource_id: Mapped[str | None] = mapped_column(String(128))
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    outcome: Mapped[str] = mapped_column(String(16), index=True)
    request_id: Mapped[UUID] = mapped_column(index=True)
    source_ip: Mapped[str | None] = mapped_column(String(45))
    status_code: Mapped[int | None]
    before: Mapped[Snapshot] = mapped_column(JSONB)
    after: Mapped[Snapshot] = mapped_column(JSONB)


Index("ix_audit_events_time_id", AuditEvent.occurred_at, AuditEvent.id)
