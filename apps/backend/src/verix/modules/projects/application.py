from uuid import UUID

from sqlalchemy import Select, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from verix.modules.audit.public import PROJECT_CREATE, transaction_event

from .contracts import Project, ProjectAccess, ProjectMissing
from .models import ProjectRecord


def _visible(access: ProjectAccess) -> Select[tuple[ProjectRecord]]:
    statement = select(ProjectRecord)
    if not access.super_admin:
        statement = statement.where(ProjectRecord.owner_id == access.actor_id)
    return statement


def _to_project(record: ProjectRecord) -> Project:
    return Project(
        id=record.id,
        business_number=record.business_number,
        name=record.name,
        description=record.description,
        created_at=record.created_at,
    )


class Projects:
    def __init__(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        self._sessions = sessions

    async def list(self, access: ProjectAccess) -> list[Project]:
        async with self._sessions() as db:
            rows = await db.scalars(
                _visible(access).order_by(ProjectRecord.created_at.desc(), ProjectRecord.id.desc())
            )
            return [_to_project(row) for row in rows]

    async def get(self, access: ProjectAccess, project_id: UUID) -> Project:
        async with self._sessions() as db:
            record = await db.scalar(_visible(access).where(ProjectRecord.id == project_id))
            if record is None:
                raise ProjectMissing
            return _to_project(record)

    @staticmethod
    async def create(
        db: AsyncSession, actor_id: UUID, name: str, description: str | None
    ) -> Project:
        record = ProjectRecord(owner_id=actor_id, name=name, description=description)
        db.add(record)
        await db.flush()
        transaction_event(
            db,
            PROJECT_CREATE,
            actor_id=actor_id,
            resource_id=record.id,
            after={"business_number": record.business_number},
        )
        return _to_project(record)
