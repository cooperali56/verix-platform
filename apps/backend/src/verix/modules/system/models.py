from datetime import datetime
from uuid import UUID

from sqlalchemy import CheckConstraint, DateTime, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from verix.shared.database import Base

from .registry import Value


class ConfigState(Base):
    __tablename__ = "system_configuration"
    __table_args__ = (CheckConstraint("id = 1 AND version >= 1", name="singleton_version"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    version: Mapped[int]
    overrides: Mapped[dict[str, Value]] = mapped_column(JSONB)


class ConfigChange(Base):
    __tablename__ = "system_configuration_changes"

    version: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    actor_id: Mapped[UUID]
    request_id: Mapped[str] = mapped_column(String(36))
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    before: Mapped[dict[str, Value]] = mapped_column(JSONB)
    after: Mapped[dict[str, Value]] = mapped_column(JSONB)
