from dataclasses import dataclass
from datetime import datetime
from uuid import UUID


@dataclass(frozen=True, slots=True)
class Project:
    id: UUID
    business_number: str
    name: str
    description: str | None
    created_at: datetime


@dataclass(frozen=True, slots=True)
class ProjectAccess:
    actor_id: UUID
    super_admin: bool


class ProjectMissing(Exception):
    pass
