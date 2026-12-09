import asyncio

from alembic import context
from sqlalchemy import Connection, pool
from sqlalchemy.ext.asyncio import create_async_engine

from verix.core.config import DatabaseSettings
from verix.infrastructure.database import database_url
from verix.modules.ai_hub import models as ai_hub_models
from verix.modules.audit import models as audit_models
from verix.modules.identity import models as identity_models
from verix.modules.projects import models as project_models
from verix.modules.system import models as system_models
from verix.modules.tasks import models as task_models
from verix.shared.database import Base

# Load module model declarations before comparing the shared metadata.
assert audit_models.AuditEvent.metadata is Base.metadata
assert identity_models.User.metadata is Base.metadata
assert project_models.ProjectRecord.metadata is Base.metadata
assert system_models.ConfigState.metadata is Base.metadata
assert task_models.TaskRun.metadata is Base.metadata
assert ai_hub_models.AiAsset.metadata is Base.metadata
assert ai_hub_models.AiRun.metadata is Base.metadata
assert ai_hub_models.AiRunEvent.metadata is Base.metadata
assert ai_hub_models.AiBuilderWorkspace.metadata is Base.metadata
assert ai_hub_models.AiBuilderRun.metadata is Base.metadata
assert ai_hub_models.AiSceneBinding.metadata is Base.metadata
assert ai_hub_models.AiBusinessCandidate.metadata is Base.metadata
assert ai_hub_models.AiEvalDataset.metadata is Base.metadata
assert ai_hub_models.AiEvalExperiment.metadata is Base.metadata


def run_migrations(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=Base.metadata, compare_type=True)
    with context.begin_transaction():
        context.run_migrations()


async def run_online(settings: DatabaseSettings) -> None:
    engine = create_async_engine(
        database_url(settings),
        poolclass=pool.NullPool,
        hide_parameters=True,
        connect_args={"connect_timeout": settings.dependency_timeout},
    )
    try:
        async with engine.connect() as connection:
            await connection.run_sync(run_migrations)
    finally:
        await engine.dispose()


def run_offline(settings: DatabaseSettings) -> None:
    context.configure(
        url=database_url(settings),
        target_metadata=Base.metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


settings = DatabaseSettings.model_validate({})
if context.is_offline_mode():
    run_offline(settings)
else:
    asyncio.run(run_online(settings))
