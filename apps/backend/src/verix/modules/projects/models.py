from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, Index, String, func
from sqlalchemy.orm import Mapped, mapped_column

from verix.shared.database import Base, BusinessNumber, EntityID


class ProjectRecord(Base):
    __tablename__ = "projects"
    __table_args__ = (
        Index("ix_projects_owner_created", "owner_id", "created_at", "id"),
        Index("ix_projects_created", "created_at", "id"),
    )

    id: Mapped[EntityID]
    business_number: Mapped[BusinessNumber]
    owner_id: Mapped[UUID]
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(String(1000))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
