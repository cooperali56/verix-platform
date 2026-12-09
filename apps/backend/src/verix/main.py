from asyncio import gather, sleep
from collections.abc import AsyncGenerator, AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from importlib.metadata import version
from typing import Any, cast
from uuid import UUID, uuid4

import sqlalchemy as sa
import structlog
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.sse import ServerSentEvent
from redis.exceptions import RedisError
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from starlette.exceptions import HTTPException
from starlette.types import Scope

from verix.core.audit_context import current_context
from verix.core.config import Settings
from verix.core.errors import ErrorResponse, handle_http_error, handle_validation_error, request_id
from verix.core.middleware import RequestContextMiddleware
from verix.infrastructure.health import check_broker, check_dependencies
from verix.infrastructure.resources import Resources, open_resources
from verix.module_manifest import ModuleManifest, resolve_modules
from verix.modules.ai_hub import scenes as ai_scenes
from verix.modules.ai_hub.api import RunSubmit as AiRunSubmit
from verix.modules.ai_hub.api import ai_router
from verix.modules.ai_hub.application import (
    AssetService as AiAssetService,
)
from verix.modules.ai_hub.application import (
    CapabilityService as AiCapabilityService,
)
from verix.modules.ai_hub.application import (
    ResourceService as AiResourceService,
)
from verix.modules.ai_hub.application import (
    RunService as AiRunService,
)
from verix.modules.ai_hub.builder_api import BuildRequest as BuilderBuildRequest
from verix.modules.ai_hub.builder_api import WorkspaceCreate as BuilderWorkspaceCreate
from verix.modules.ai_hub.builder_api import WorkspaceUpdate as BuilderWorkspaceUpdate
from verix.modules.ai_hub.builder_api import builder_router
from verix.modules.ai_hub.contracts import (
    CapabilityMissing as AiCapabilityMissing,
)
from verix.modules.ai_hub.contracts import (
    InvalidConfiguration as AiHubInvalidConfiguration,
)
from verix.modules.ai_hub.contracts import (
    NotPublished as AiNotPublished,
)
from verix.modules.ai_hub.contracts import (
    Run as AiRun,
)
from verix.modules.ai_hub.evaluation_api import (
    DatasetCreate as EvalDatasetCreate,
)
from verix.modules.ai_hub.evaluation_api import (
    DatasetVersionCreate as EvalDatasetVersionCreate,
)
from verix.modules.ai_hub.evaluation_api import (
    EvaluatorCreate as EvalEvaluatorCreate,
)
from verix.modules.ai_hub.evaluation_api import (
    ExperimentCreate as EvalExperimentCreate,
)
from verix.modules.ai_hub.evaluation_api import (
    PolicyUpsert as EvalPolicyUpsert,
)
from verix.modules.ai_hub.evaluation_api import (
    QualityCheckRequest as EvalQualityCheckRequest,
)
from verix.modules.ai_hub.evaluation_api import (
    SamplesCreate as EvalSamplesCreate,
)
from verix.modules.ai_hub.evaluation_api import evaluation_router
from verix.modules.ai_hub.integration_api import (
    AdoptionRequest as IntegrationAdoptionRequest,
)
from verix.modules.ai_hub.integration_api import (
    BindingCreate as IntegrationBindingCreate,
)
from verix.modules.ai_hub.integration_api import (
    FeedbackRequest as IntegrationFeedbackRequest,
)
from verix.modules.ai_hub.integration_api import (
    RejectionRequest as IntegrationRejectionRequest,
)
from verix.modules.ai_hub.integration_api import (
    SceneExecute as IntegrationSceneExecute,
)
from verix.modules.ai_hub.integration_api import (
    integration_router,
)
from verix.modules.ai_hub.models import (
    AiBuilderMessage,
    AiBuilderRun,
    AiBuilderWorkspace,
    AiEvalSample,
    AiRunEvent,
    BuilderRunStatus,
    BuilderWorkspaceStatus,
    RunStatus,
)
from verix.modules.ai_hub.models import AiRun as AiRunModel
from verix.modules.ai_hub.providers import PROVIDERS
from verix.modules.ai_hub.runtime import append_event
from verix.modules.audit.api import audit_router
from verix.modules.audit.contracts import Outcome
from verix.modules.audit.registry import ACCESS, ROUTES
from verix.modules.audit.service import independent_event
from verix.modules.identity.accounts import Accounts
from verix.modules.identity.accounts_api import accounts_router
from verix.modules.identity.api import identity_router
from verix.modules.identity.application import Identity
from verix.modules.identity.authorization import Forbidden, Unauthenticated
from verix.modules.identity.credentials import LocalPasswords
from verix.modules.identity.permissions import Permission
from verix.modules.identity.rate_limit import LoginLimiter
from verix.modules.identity.rbac import Rbac
from verix.modules.identity.rbac_api import RBAC_ERRORS, handle_rbac_error, rbac_router
from verix.modules.identity.tokens import AccessTokens
from verix.modules.projects.api import project_router
from verix.modules.projects.models import ProjectRecord
from verix.modules.projects.public import ProjectAccess, ProjectMissing, Projects
from verix.modules.system.api import health_router, system_router
from verix.modules.system.application import Dependencies, Readiness
from verix.modules.system.config_api import ConfigUpdate, configuration_router
from verix.modules.system.configuration import ConfigurationService
from verix.modules.system.registry import Configuration
from verix.modules.tasks.api import Action, task_router
from verix.modules.tasks.models import TaskRun as CeleryTaskRun
from verix.modules.tasks.models import TaskStatus

API_VERSION = "0.1.0"
API_V1_PREFIX = "/api/v1"
log = structlog.stdlib.get_logger(__name__)


def create_app(settings: Settings | None = None) -> FastAPI:
    config = settings if settings is not None else Settings.model_validate({})
    key = bytes.fromhex(config.auth_signing_key.get_secret_value())
    development = config.environment != "production"

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncGenerator[None]:
        async with open_resources(config) as resources:
            app.state.resources = resources
            passwords = LocalPasswords()
            configuration = ConfigurationService(resources.sessions, resources.redis)
            app.state.configuration = configuration
            limiter = LoginLimiter(resources.redis, key, configuration.login_attempts)
            identity = Identity(
                resources.sessions,
                AccessTokens(key),
                passwords,
                limiter,
            )
            app.state.identity = identity
            rbac = Rbac(resources.sessions, identity)
            app.state.rbac = rbac
            app.state.projects = Projects(resources.sessions)
            app.state.accounts = Accounts(resources.sessions, identity, rbac, passwords, limiter)
            ai_assets = AiAssetService(resources.sessions)
            ai_capabilities = AiCapabilityService(resources.sessions)
            ai_resources_svc = AiResourceService(resources.sessions)
            ai_runs = AiRunService(resources.sessions)
            app.state.ai_assets = ai_assets
            app.state.ai_capabilities = ai_capabilities
            app.state.ai_resources = ai_resources_svc
            app.state.ai_runs = ai_runs
            try:
                log.info("backend_started")
                yield
            finally:
                del app.state.configuration
                del app.state.accounts
                del app.state.projects
                del app.state.ai_runs
                del app.state.ai_resources
                del app.state.ai_capabilities
                del app.state.ai_assets
                del app.state.rbac
                del app.state.identity
                del app.state.resources
        log.info("backend_stopped")

    async def readiness(request: Request) -> Readiness:
        resources = cast(Resources, request.app.state.resources)
        postgres, redis, rabbitmq = await check_dependencies(resources, config.dependency_timeout)
        return Readiness(
            status="ready" if postgres and redis and rabbitmq else "unavailable",
            dependencies=Dependencies(postgres=postgres, redis=redis, rabbitmq=rabbitmq),
        )

    def get_identity(request: Request) -> Identity:
        return cast(Identity, request.app.state.identity)

    def get_rbac(request: Request) -> Rbac:
        return cast(Rbac, request.app.state.rbac)

    def get_accounts(request: Request) -> Accounts:
        return cast(Accounts, request.app.state.accounts)

    async def require_system(request: Request, token: str) -> None:
        await get_rbac(request).require(token, Permission.SYSTEM_READ)

    async def can_read_system(request: Request, token: str) -> bool:
        try:
            await require_system(request, token)
        except (Forbidden, Unauthenticated):
            return False
        return True

    def get_configuration(request: Request) -> ConfigurationService:
        return cast(ConfigurationService, request.app.state.configuration)

    async def require_config_read(request: Request, token: str) -> None:
        await get_rbac(request).require(token, Permission.CONFIG_READ)

    async def update_configuration(
        request: Request, token: str, data: ConfigUpdate
    ) -> Configuration:
        service = get_configuration(request)
        async with get_rbac(request).mutation(token, Permission.CONFIG_UPDATE) as (db, actor):
            if not actor.access.super_admin:
                raise Forbidden
            updated = await service.update(
                db,
                actor.id,
                request_id(request),
                data.version,
                data.changes,
                data.confirm_security,
            )
        await service.invalidate(data.version, updated.version)
        return updated

    def _ai_run_dto(row: AiRunModel) -> AiRun:
        return AiRun(
            id=row.id,
            business_number=row.business_number,
            project_id=row.project_id,
            actor_id=row.actor_id,
            capability_id=row.capability_id,
            capability_version=row.capability_version,
            provider=row.provider,
            status=row.status,
            input=row.input or {},
            output=row.output,
            error_code=row.error_code,
            error_message=row.error_message,
            usage=row.usage,
            trace_id=row.trace_id,
            task_run_id=row.task_run_id,
            idempotency_key=row.idempotency_key,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )

    def audit_sessions(request: Request) -> async_sessionmaker[AsyncSession]:
        return cast(Resources, request.app.state.resources).sessions

    async def authorize_audit(request: Request, token: str, export: bool) -> UUID:
        rbac = get_rbac(request)
        actor = await rbac.require(token, Permission.AUDIT_READ)
        if export and not actor.access.allows(Permission.AUDIT_EXPORT):
            raise Forbidden
        return actor.id

    def task_permission(action: Action) -> Permission:
        return Permission(f"task:{action}")

    async def require_task(request: Request, token: str, action: Action) -> None:
        await get_rbac(request).require(token, task_permission(action))
        if action != "read":
            await get_rbac(request).require(token, Permission.TASK_READ)

    async def allow_task_stream(request: Request, token: str) -> bool:
        try:
            await require_task(request, token, "read")
        except (Forbidden, Unauthenticated):
            return False
        return True

    @asynccontextmanager
    async def mutate_task(
        request: Request, token: str, action: Action
    ) -> AsyncGenerator[tuple[AsyncSession, UUID]]:
        async with get_rbac(request).mutation(token, task_permission(action)) as (db, actor):
            if not actor.access.allows(Permission.TASK_READ):
                raise Forbidden
            yield db, actor.id

    def get_projects(request: Request) -> Projects:
        return cast(Projects, request.app.state.projects)

    async def require_project_read(request: Request, token: str) -> ProjectAccess:
        actor = await get_rbac(request).require(token, Permission.PROJECT_READ)
        return ProjectAccess(actor.id, actor.access.super_admin)

    @asynccontextmanager
    async def mutate_project(
        request: Request, token: str
    ) -> AsyncGenerator[tuple[AsyncSession, UUID]]:
        async with get_rbac(request).mutation(token, Permission.PROJECT_CREATE) as (db, actor):
            if not actor.access.allows(Permission.PROJECT_READ):
                raise Forbidden
            yield db, actor.id

    async def task_service_health(request: Request) -> tuple[bool, bool, bool, bool]:
        resources = cast(Resources, request.app.state.resources)

        async def heartbeats() -> tuple[bool, bool, bool]:
            try:
                worker, beat = await resources.redis.mget("verix:tasks:worker", "verix:tasks:beat")
            except RedisError:
                return False, False, False
            return bool(worker), bool(beat), True

        broker_ok, (worker_ok, beat_ok, redis_ok) = await gather(
            check_broker(resources.broker, config.dependency_timeout), heartbeats()
        )
        return worker_ok, beat_ok, broker_ok, redis_ok

    # ── AI Hub callbacks ──────────────────────────────────────────

    def get_ai_assets(request: Request) -> AiAssetService:
        return cast(AiAssetService, request.app.state.ai_assets)

    def get_ai_capabilities(request: Request) -> AiCapabilityService:
        return cast(AiCapabilityService, request.app.state.ai_capabilities)

    def get_ai_resources(request: Request) -> AiResourceService:
        return cast(AiResourceService, request.app.state.ai_resources)

    def get_ai_runs(request: Request) -> AiRunService:
        return cast(AiRunService, request.app.state.ai_runs)

    async def require_private_network(request: Request, token: str) -> None:
        """内网访问（SSRF 白名单）需独立权限，防止普通用户扩大出站范围。"""
        await get_rbac(request).require(token, Permission.AI_NETWORK_PRIVATE)

    async def _ensure_project_scope(
        request: Request, actor: object, project_id: UUID, db: AsyncSession | None = None
    ) -> None:
        """项目作用域校验：非 super_admin 仅能操作自己拥有的项目。"""
        principal = cast(Any, actor)
        if db is None:
            access = ProjectAccess(principal.id, principal.access.super_admin)
            try:
                await get_projects(request).get(access, project_id)
            except ProjectMissing:
                raise Forbidden from None
            return
        statement = select(ProjectRecord.id).where(ProjectRecord.id == project_id)
        if not principal.access.super_admin:
            statement = statement.where(ProjectRecord.owner_id == principal.id)
        if await db.scalar(statement) is None:
            raise Forbidden

    async def require_ai_project(
        request: Request, token: str, permission: str, project_id: UUID
    ) -> UUID:
        """校验 AI Hub 读操作的能力权限与项目作用域，返回 actor ID。"""
        actor = await get_rbac(request).require(token, Permission(permission))
        await _ensure_project_scope(request, actor, project_id)
        return actor.id

    @asynccontextmanager
    async def mutate_ai_project(
        request: Request, token: str, permission: str, project_id: UUID
    ) -> AsyncGenerator[tuple[AsyncSession, UUID]]:
        """AI Hub 写操作：RBAC mutation + 项目作用域校验。"""
        perm = Permission(permission)
        async with get_rbac(request).mutation(token, perm) as (db, actor):
            await _ensure_project_scope(request, actor, project_id, db)
            yield db, actor.id

    async def submit_ai_run(request: Request, token: str, data: AiRunSubmit) -> AiRun:
        """创建 AiRun + Celery TaskRun 并返回 Run DTO（202 Accepted）。"""
        rbac = get_rbac(request)
        caps = get_ai_capabilities(request)

        actor = await rbac.require(token, Permission.AI_RUN_SUBMIT)

        if data.provider not in PROVIDERS:
            raise HTTPException(422, f"不支持的 Provider: {data.provider}")

        async with audit_sessions(request).begin() as db:
            # 项目作用域：非 super_admin 仅能提交自己项目的 Run
            if not actor.access.super_admin:
                owned = await db.scalar(
                    select(ProjectRecord.id).where(
                        ProjectRecord.id == data.project_id,
                        ProjectRecord.owner_id == actor.id,
                    )
                )
                if owned is None:
                    raise Forbidden
            else:
                exists = await db.scalar(
                    select(ProjectRecord.id).where(ProjectRecord.id == data.project_id)
                )
                if exists is None:
                    raise HTTPException(422)

            # Capability 必须属于该项目且已发布
            try:
                capability = await caps.get(db, data.project_id, data.capability_id)
                cap_version = await caps.published_version(db, capability.id)
            except AiCapabilityMissing:
                raise HTTPException(422) from None
            except AiNotPublished:
                raise HTTPException(409) from None

            task = CeleryTaskRun(kind="ai.execute", queue="maintenance", actor_id=actor.id)
            db.add(task)
            await db.flush()

            ai_run = AiRunModel(
                project_id=data.project_id,
                actor_id=actor.id,
                capability_id=data.capability_id,
                capability_version=cap_version.version,
                provider=data.provider,
                input=dict(data.input or {}),
                task_run_id=task.id,
                idempotency_key=uuid4(),
            )
            db.add(ai_run)
            await db.flush()
            # 服务端生成的业务编号/时间戳需显式刷新（异步 Session 不可隐式懒加载）
            await db.refresh(ai_run)
            return AiRun(
                id=ai_run.id,
                business_number=ai_run.business_number,
                project_id=ai_run.project_id,
                actor_id=ai_run.actor_id,
                capability_id=ai_run.capability_id,
                capability_version=ai_run.capability_version,
                provider=ai_run.provider,
                status=ai_run.status,
                input=ai_run.input or {},
                output=ai_run.output,
                error_code=ai_run.error_code,
                error_message=ai_run.error_message,
                usage=ai_run.usage,
                trace_id=ai_run.trace_id,
                task_run_id=ai_run.task_run_id,
                idempotency_key=ai_run.idempotency_key,
                created_at=ai_run.created_at,
                updated_at=ai_run.updated_at,
            )

    async def cancel_ai_run(request: Request, token: str, project_id: UUID, run_id: UUID) -> AiRun:
        """请求取消 AI Run；区分取消请求与最终取消，幂等。"""
        rbac = get_rbac(request)
        actor = await rbac.require(token, Permission.AI_RUN_CANCEL)

        async with audit_sessions(request).begin() as db:
            if not actor.access.super_admin:
                owned = await db.scalar(
                    select(ProjectRecord.id).where(
                        ProjectRecord.id == project_id, ProjectRecord.owner_id == actor.id
                    )
                )
                if owned is None:
                    raise Forbidden

            run = await db.get(AiRunModel, run_id, with_for_update=True)
            if run is None or run.project_id != project_id:
                raise HTTPException(404)

            if run.status in (
                RunStatus.SUCCEEDED,
                RunStatus.FAILED,
                RunStatus.CANCELLED,
                RunStatus.TIMED_OUT,
            ):
                # 终态不可取消；重复取消返回当前真实状态（幂等）
                await db.refresh(run)
                return _ai_run_dto(run)

            previous = run.status
            if run.status in (RunStatus.QUEUED, RunStatus.CANCEL_REQUESTED):
                # 排队中：直接置为 cancelled，Worker 不会再领取执行
                run.status = RunStatus.CANCELLED
                event_type = "run.cancelled"
            else:
                # 运行中：仅记录取消请求，由 Worker 在边界检查
                run.status = RunStatus.CANCEL_REQUESTED
                event_type = "run.cancel_requested"

            # 同步取消底层 TaskRun（Worker 在 claim/_batch 前会检查）
            if run.task_run_id is not None:
                task = await db.get(CeleryTaskRun, run.task_run_id, with_for_update=True)
                if task is not None and task.status in ("queued", "running"):
                    task.status = (
                        TaskStatus.CANCELLED if task.status == "queued" else "cancel_requested"
                    )
                    task.cancel_requested_at = datetime.now(UTC)
                    task.updated_at = datetime.now(UTC)

            await append_event(
                db, run.id, event_type, {"previous": str(previous), "by": str(actor.id)}
            )
            await db.flush()
            await db.refresh(run)
            return _ai_run_dto(run)

    async def build_ai_event_stream(
        request: Request, project_id: UUID, run_id: UUID, after: int
    ) -> AsyncIterator[ServerSentEvent]:
        """SSE：回放持久化事件（seq > after）后轮询至终态，不重复执行任务。"""
        sessions = audit_sessions(request)
        # 首次校验 Run 归属，避免跨项目订阅
        async with sessions() as db:
            run = await db.get(AiRunModel, run_id)
            if run is None or run.project_id != project_id:
                raise HTTPException(404)
        last = after
        idle = 0
        while True:
            batch: list[AiRunEvent] = []
            async with sessions() as db:
                rows = await db.scalars(
                    select(AiRunEvent)
                    .where(AiRunEvent.run_id == run_id, AiRunEvent.seq > last)
                    .order_by(AiRunEvent.seq)
                    .limit(100)
                )
                batch = list(rows)
                current = await db.get(AiRunModel, run_id)
                status_value = current.status if current is not None else None
            # 每轮刷新终态：事件消费完毕后才能安全关闭流
            terminal = status_value in (
                RunStatus.SUCCEEDED,
                RunStatus.FAILED,
                RunStatus.CANCELLED,
                RunStatus.TIMED_OUT,
            )
            if batch:
                idle = 0
                for event in batch:
                    last = event.seq
                    # data 传 dict，由 FastAPI SSE 层统一 JSON 序列化（避免二次编码）
                    yield ServerSentEvent(
                        event=event.type,
                        id=str(event.seq),
                        data={
                            "run_id": str(run_id),
                            "seq": event.seq,
                            "type": event.type,
                            "data": event.data or {},
                        },
                    )
                continue
            if terminal:
                # 已到终态且无新事件：结束流
                # 关闭哨兵不携带 seq id，避免与最后一条持久化事件重复
                yield ServerSentEvent(
                    event="stream.closed",
                    data={"run_id": str(run_id), "status": str(status_value)},
                )
                return
            idle += 1
            if idle % 15 == 0:
                # 心跳，保持连接；不改变任务状态
                yield ServerSentEvent(comment="keep-alive")
            await sleep(1)

    # ── AI Builder callbacks ──────────────────────────────────────

    async def _require_builder_access(request: Request, token: str) -> Any:
        return await get_rbac(request).require(token, Permission.AI_BUILDER_USE)

    async def _load_workspace(
        request: Request, token: str, project_id: UUID, workspace_id: UUID
    ) -> tuple[Any, dict[str, Any]]:
        """校验权限、项目归属与工作空间归属，返回 (actor, workspace DTO)。"""
        actor = await _require_builder_access(request, token)
        async with audit_sessions(request)() as db:
            if not actor.access.super_admin:
                owned = await db.scalar(
                    select(ProjectRecord.id).where(
                        ProjectRecord.id == project_id, ProjectRecord.owner_id == actor.id
                    )
                )
                if owned is None:
                    raise Forbidden
            else:
                exists = await db.scalar(
                    select(ProjectRecord.id).where(ProjectRecord.id == project_id)
                )
                if exists is None:
                    raise HTTPException(404)
            row = await db.get(AiBuilderWorkspace, workspace_id)
            if row is None or row.project_id != project_id:
                raise HTTPException(404)
        return actor, _workspace_dto(row)

    def _workspace_dto(row: AiBuilderWorkspace) -> dict[str, Any]:
        return {
            "workspace_id": str(row.id),
            "business_number": row.business_number,
            "project_id": str(row.project_id),
            "owner_id": str(row.owner_id),
            "name": row.name,
            "description": row.description,
            "status": row.status,
            "created_at": row.created_at.isoformat(),
            "updated_at": row.updated_at.isoformat(),
            "archived_at": row.archived_at.isoformat() if row.archived_at else None,
        }

    async def require_workspace_dto(
        request: Request, token: str, project_id: UUID, workspace_id: UUID
    ) -> dict[str, Any]:
        _actor, dto = await _load_workspace(request, token, project_id, workspace_id)
        return dto

    async def create_builder_workspace(
        request: Request, token: str, data: BuilderWorkspaceCreate
    ) -> dict[str, Any]:
        actor = await _require_builder_access(request, token)
        async with audit_sessions(request).begin() as db:
            if not actor.access.super_admin:
                owned = await db.scalar(
                    select(ProjectRecord.id).where(
                        ProjectRecord.id == data.project_id,
                        ProjectRecord.owner_id == actor.id,
                    )
                )
                if owned is None:
                    raise Forbidden
            row = AiBuilderWorkspace(
                project_id=data.project_id,
                owner_id=actor.id,
                name=data.name,
                description=data.description,
            )
            db.add(row)
            await db.flush()
            await db.refresh(row)
            return _workspace_dto(row)

    async def list_builder_workspaces(
        request: Request, token: str, project_id: UUID
    ) -> list[dict[str, Any]]:
        actor = await _require_builder_access(request, token)
        async with audit_sessions(request)() as db:
            if not actor.access.super_admin:
                owned = await db.scalar(
                    select(ProjectRecord.id).where(
                        ProjectRecord.id == project_id, ProjectRecord.owner_id == actor.id
                    )
                )
                if owned is None:
                    raise Forbidden
            rows = await db.scalars(
                select(AiBuilderWorkspace)
                .where(
                    AiBuilderWorkspace.project_id == project_id,
                    AiBuilderWorkspace.owner_id == actor.id,
                )
                .order_by(AiBuilderWorkspace.updated_at.desc())
                .limit(100)
            )
            return [_workspace_dto(row) for row in rows]

    async def update_builder_workspace(
        request: Request,
        token: str,
        project_id: UUID,
        workspace_id: UUID,
        data: BuilderWorkspaceUpdate,
    ) -> dict[str, Any]:
        await _load_workspace(request, token, project_id, workspace_id)
        async with audit_sessions(request).begin() as db:
            row = await db.get(AiBuilderWorkspace, workspace_id, with_for_update=True)
            if row is None:
                raise HTTPException(404)
            if data.name is not None:
                row.name = data.name
            if data.description is not None:
                row.description = data.description
            if data.archived and row.status != BuilderWorkspaceStatus.ARCHIVED:
                row.status = BuilderWorkspaceStatus.ARCHIVED
                row.archived_at = datetime.now(UTC)
            await db.flush()
            await db.refresh(row)
            return _workspace_dto(row)

    async def submit_builder_build(
        request: Request,
        token: str,
        project_id: UUID,
        workspace_id: UUID,
        data: BuilderBuildRequest,
    ) -> dict[str, Any]:
        actor = await _require_builder_access(request, token)
        await _load_workspace(request, token, project_id, workspace_id)
        if data.message:
            async with audit_sessions(request).begin() as db:
                db.add(
                    AiBuilderMessage(
                        workspace_id=workspace_id,
                        role="user",
                        content=data.message,
                        builder_run_id=None,
                        metadata_={},
                    )
                )
        async with audit_sessions(request).begin() as db:
            workspace = await db.get(AiBuilderWorkspace, workspace_id, with_for_update=True)
            if workspace is None or workspace.status != BuilderWorkspaceStatus.ACTIVE:
                raise HTTPException(409)
            task = CeleryTaskRun(kind="ai.builder", queue="maintenance", actor_id=actor.id)
            db.add(task)
            await db.flush()
            run = AiBuilderRun(
                workspace_id=workspace_id,
                project_id=project_id,
                actor_id=actor.id,
                status=BuilderRunStatus.QUEUED,
                request=data.message,
                task_run_id=task.id,
            )
            db.add(run)
            await db.flush()
            await db.refresh(run)
            run_id, run_number = run.id, run.business_number
            await append_event(
                db,
                workspace_id,
                "run.created",
                {"builder_run_id": str(run_id), "kind": "builder"},
                builder_run_id=run_id,
            )
        return {
            "run_id": str(run_id),
            "business_number": run_number,
            "workspace_id": str(workspace_id),
            "status": BuilderRunStatus.QUEUED.value,
            "task_run_id": str(task.id),
        }

    async def require_builder_run(
        request: Request, token: str, project_id: UUID, run_id: UUID
    ) -> dict[str, Any]:
        actor = await _require_builder_access(request, token)
        async with audit_sessions(request)() as db:
            if not actor.access.super_admin:
                owned = await db.scalar(
                    select(ProjectRecord.id).where(
                        ProjectRecord.id == project_id, ProjectRecord.owner_id == actor.id
                    )
                )
                if owned is None:
                    raise Forbidden
            row = await db.get(AiBuilderRun, run_id)
            if row is None or row.project_id != project_id:
                raise HTTPException(404)
        return {"run_id": str(row.id)}

    async def cancel_builder_run(
        request: Request, token: str, project_id: UUID, run_id: UUID
    ) -> dict[str, Any]:
        actor = await _require_builder_access(request, token)
        async with audit_sessions(request).begin() as db:
            if not actor.access.super_admin:
                owned = await db.scalar(
                    select(ProjectRecord.id).where(
                        ProjectRecord.id == project_id, ProjectRecord.owner_id == actor.id
                    )
                )
                if owned is None:
                    raise Forbidden
            row = await db.get(AiBuilderRun, run_id, with_for_update=True)
            if row is None or row.project_id != project_id:
                raise HTTPException(404)
            terminal = (
                BuilderRunStatus.SUCCEEDED,
                BuilderRunStatus.FAILED,
                BuilderRunStatus.CANCELLED,
                BuilderRunStatus.TIMED_OUT,
            )
            if row.status in terminal:
                return _builder_run_dto(row)
            previous = row.status
            row.status = (
                BuilderRunStatus.CANCELLED
                if previous == BuilderRunStatus.QUEUED
                else BuilderRunStatus.CANCEL_REQUESTED
            )
            if row.task_run_id is not None:
                task = await db.get(CeleryTaskRun, row.task_run_id, with_for_update=True)
                if task is not None and task.status in ("queued", "running"):
                    task.status = (
                        TaskStatus.CANCELLED if task.status == "queued" else "cancel_requested"
                    )
                    task.cancel_requested_at = datetime.now(UTC)
                    task.updated_at = datetime.now(UTC)
            await append_event(
                db,
                row.workspace_id,
                (
                    "run.cancelled"
                    if row.status == BuilderRunStatus.CANCELLED
                    else "run.cancel_requested"
                ),
                {"previous": str(previous), "by": str(actor.id)},
                builder_run_id=run_id,
            )
            await db.flush()
            await db.refresh(row)
            return _builder_run_dto(row)

    def _builder_run_dto(row: AiBuilderRun) -> dict[str, Any]:
        return {
            "run_id": str(row.id),
            "business_number": row.business_number,
            "workspace_id": str(row.workspace_id),
            "status": row.status,
            "summary": row.summary,
            "output": row.output,
            "error_code": row.error_code,
            "error_message": row.error_message,
            "usage": row.usage,
            "debug_run_ids": row.debug_run_ids or [],
            "task_run_id": str(row.task_run_id) if row.task_run_id else None,
            "trace_id": row.trace_id,
            "created_at": row.created_at.isoformat(),
            "updated_at": row.updated_at.isoformat(),
        }

    async def build_builder_event_stream(
        request: Request, project_id: UUID, run_id: UUID, after: int
    ) -> AsyncIterator[ServerSentEvent]:
        sessions = audit_sessions(request)
        async with sessions() as db:
            run = await db.get(AiBuilderRun, run_id)
            if run is None or run.project_id != project_id:
                raise HTTPException(404)
        last, idle = after, 0
        while True:
            async with sessions() as db:
                rows = await db.scalars(
                    select(AiRunEvent)
                    .where(AiRunEvent.builder_run_id == run_id, AiRunEvent.seq > last)
                    .order_by(AiRunEvent.seq)
                    .limit(100)
                )
                batch = list(rows)
                current = await db.get(AiBuilderRun, run_id)
                status_value = current.status if current is not None else None
            terminal = status_value in (
                BuilderRunStatus.SUCCEEDED,
                BuilderRunStatus.FAILED,
                BuilderRunStatus.CANCELLED,
                BuilderRunStatus.TIMED_OUT,
            )
            if batch:
                idle = 0
                for event in batch:
                    last = event.seq
                    yield ServerSentEvent(
                        event=event.type,
                        id=str(event.seq),
                        data={
                            "run_id": str(run_id),
                            "seq": event.seq,
                            "type": event.type,
                            "data": event.data or {},
                        },
                    )
                continue
            if terminal:
                yield ServerSentEvent(
                    event="stream.closed",
                    data={"run_id": str(run_id), "status": str(status_value)},
                )
                return
            idle += 1
            if idle % 15 == 0:
                yield ServerSentEvent(comment="keep-alive")
            await sleep(1)

    # ── AI Integration callbacks ──────────────────────────────────

    async def require_integration(request: Request, token: str, permission: str) -> Any:
        return await get_rbac(request).require(token, Permission(permission))

    def _scene_dto(scene: Any) -> dict[str, Any]:
        return {
            "scene_key": scene.key,
            "module": scene.module,
            "name": scene.name,
            "description": scene.description,
            "contract_version": scene.contract_version,
            "input_schema": scene.input_schema,
            "output_schema": scene.output_schema,
            "mode": scene.mode.value,
            "execution_type": scene.execution_type,
            "context_requirements": list(scene.context_requirements),
            "permissions": list(scene.permissions),
            "risk": scene.risk.value,
            "adoption": scene.adoption.value,
            "business_object_type": scene.business_object_type,
            "notes": scene.notes,
        }

    def list_integration_scenes() -> list[dict[str, Any]]:
        return [_scene_dto(scene) for scene in ai_scenes.all_scenes()]

    async def _assert_project(
        request: Request, actor: Any, project_id: UUID, db: Any = None
    ) -> None:
        async with audit_sessions(request)() as own_db:
            statement = select(ProjectRecord.id).where(ProjectRecord.id == project_id)
            if not actor.access.super_admin:
                statement = statement.where(ProjectRecord.owner_id == actor.id)
            if await own_db.scalar(statement) is None:
                raise Forbidden

    async def assert_integration_project(request: Request, actor: Any, project_id: UUID) -> None:
        await _assert_project(request, actor, project_id)

    async def list_scene_capabilities(
        request: Request, token: str, project_id: UUID, scene_key: str
    ) -> list[dict[str, Any]]:
        from verix.modules.ai_hub.integration import BindingService

        actor = await require_integration(request, token, "ai:scene:read")
        await _assert_project(request, actor, project_id)
        async with audit_sessions(request)() as db:
            return await BindingService(audit_sessions(request)).list_compatible(
                db, project_id, scene_key
            )

    async def bind_scene(
        request: Request, token: str, data: IntegrationBindingCreate
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.integration import BindingService

        actor = await require_integration(request, token, "ai:scene:bind")
        await _assert_project(request, actor, data.project_id)
        try:
            async with audit_sessions(request).begin() as db:
                binding = await BindingService(audit_sessions(request)).bind(
                    db,
                    data.project_id,
                    data.scene_key,
                    data.capability_id,
                    actor.id,
                    data.capability_version,
                )
        except AiHubInvalidConfiguration as exc:
            raise HTTPException(422, detail=str(exc)) from None
        return {
            "binding_id": str(binding.id),
            "project_id": str(binding.project_id),
            "scene_key": binding.scene_key,
            "scene_version": binding.scene_version,
            "capability_id": str(binding.capability_id),
            "capability_version": binding.capability_version,
            "status": binding.status,
            "revision": binding.revision,
            "updated_at": binding.updated_at.isoformat(),
        }

    async def get_scene_binding(
        request: Request, token: str, project_id: UUID, scene_key: str
    ) -> dict[str, Any] | None:
        from verix.modules.ai_hub.integration import BindingService

        actor = await require_integration(request, token, "ai:scene:read")
        await _assert_project(request, actor, project_id)
        async with audit_sessions(request)() as db:
            binding = await BindingService(audit_sessions(request)).current(
                db, project_id, scene_key
            )
        if binding is None:
            return None
        return {
            "binding_id": str(binding.id),
            "project_id": str(binding.project_id),
            "scene_key": binding.scene_key,
            "scene_version": binding.scene_version,
            "capability_id": str(binding.capability_id),
            "capability_version": binding.capability_version,
            "status": binding.status,
            "revision": binding.revision,
            "updated_at": binding.updated_at.isoformat(),
        }

    async def execute_scene(
        request: Request, token: str, data: IntegrationSceneExecute
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.integration import execute_scene as run_scene

        actor = await require_integration(request, token, "ai:scene:execute")
        await _assert_project(request, actor, data.project_id)
        idem_header = request.headers.get("idempotency-key")
        idempotency: UUID | None = None
        if idem_header:
            try:
                idempotency = UUID(idem_header)
            except ValueError:
                raise HTTPException(422) from None
        try:
            result = await run_scene(
                audit_sessions(request),
                project_id=data.project_id,
                actor_id=actor.id,
                scene_key=data.scene_key,
                payload=dict(data.input or {}),
                business_ref=dict(data.business_ref or {}),
                idempotency_key=idempotency,
            )
        except AiHubInvalidConfiguration as exc:
            raise HTTPException(422, detail=str(exc)) from None
        return {
            "run_id": str(result.run_id),
            "business_number": result.business_number,
            "candidate_id": str(result.candidate_id),
            "candidate_number": result.candidate_number,
            "candidate_status": result.status,
            "output": result.output,
        }

    async def get_candidate(
        request: Request, token: str, project_id: UUID, candidate_id: UUID
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.models import AiBusinessCandidate

        actor = await require_integration(request, token, "ai:candidate:read")
        await _assert_project(request, actor, project_id)
        async with audit_sessions(request)() as db:
            row = await db.get(AiBusinessCandidate, candidate_id)
            if row is None or row.project_id != project_id:
                raise HTTPException(404)
        return _candidate_dto(row)

    def _candidate_dto(row: Any) -> dict[str, Any]:
        return {
            "candidate_id": str(row.id),
            "business_number": row.business_number,
            "project_id": str(row.project_id),
            "scene_key": row.scene_key,
            "scene_version": row.scene_version,
            "binding_revision": row.binding_revision,
            "run_id": str(row.run_id),
            "capability_id": str(row.capability_id),
            "capability_version": row.capability_version,
            "business_ref": row.business_ref or {},
            "payload": row.payload or {},
            "items": row.items or [],
            "item_count": len(row.items or []),
            "status": row.status,
            "adopted_refs": row.adopted_refs or [],
            "created_at": row.created_at.isoformat(),
            "decided_at": row.decided_at.isoformat() if row.decided_at else None,
        }

    async def adopt_candidate(
        request: Request,
        token: str,
        candidate_id: UUID,
        project_id: UUID,
        data: IntegrationAdoptionRequest,
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.integration import AdoptionBlocked
        from verix.modules.ai_hub.integration import adopt_candidate as adopt

        actor = await require_integration(request, token, "ai:candidate:adopt")
        await _assert_project(request, actor, project_id)
        try:
            outcome = await adopt(
                audit_sessions(request),
                project_id=project_id,
                actor_id=actor.id,
                candidate_id=candidate_id,
                indexes=data.indexes,
            )
        except AdoptionBlocked as exc:
            # 业务模块未就绪：明确 409，不伪造业务保存
            raise HTTPException(409, detail=str(exc)) from None
        except AiHubInvalidConfiguration as exc:
            raise HTTPException(422, detail=str(exc)) from None
        return {
            "candidate_id": str(outcome.candidate_id),
            "status": outcome.status,
            "adopted_refs": outcome.adopted_refs,
            "skipped_indexes": outcome.skipped_indexes,
        }

    async def reject_candidate(
        request: Request,
        token: str,
        candidate_id: UUID,
        project_id: UUID,
        data: IntegrationRejectionRequest,
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.integration import reject_candidate as reject

        actor = await require_integration(request, token, "ai:candidate:adopt")
        await _assert_project(request, actor, project_id)
        try:
            await reject(audit_sessions(request), project_id=project_id, candidate_id=candidate_id)
        except AiHubInvalidConfiguration as exc:
            raise HTTPException(422, detail=str(exc)) from None
        return {"candidate_id": str(candidate_id), "status": "rejected"}

    async def submit_integration_feedback(
        request: Request, token: str, data: IntegrationFeedbackRequest
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.integration import submit_feedback

        actor = await require_integration(request, token, "ai:feedback:write")
        await _assert_project(request, actor, data.project_id)
        try:
            return await submit_feedback(
                audit_sessions(request),
                project_id=data.project_id,
                actor_id=actor.id,
                scene_key=data.scene_key,
                run_id=data.run_id,
                candidate_id=data.candidate_id,
                verdict=data.verdict,
                adoption=data.adoption,
                reason=data.reason,
                edited_summary=data.edited_summary,
            )
        except AiHubInvalidConfiguration as exc:
            raise HTTPException(422, detail=str(exc)) from None

    async def trace_business_object(
        request: Request, token: str, project_id: UUID, object_type: str, object_id: str
    ) -> list[dict[str, Any]]:
        from verix.modules.ai_hub.integration import trace_by_business_object

        actor = await require_integration(request, token, "ai:candidate:read")
        await _assert_project(request, actor, project_id)
        async with audit_sessions(request)() as db:
            return await trace_by_business_object(db, project_id, object_type, object_id)

    # ── AI Evaluation callbacks ───────────────────────────────────

    async def require_eval(request: Request, token: str, permission: str) -> Any:
        return await get_rbac(request).require(token, Permission(permission))

    def _dataset_dto(row: Any) -> dict[str, Any]:
        return {
            "dataset_id": str(row.id),
            "business_number": row.business_number,
            "project_id": str(row.project_id),
            "name": row.name,
            "description": row.description,
            "created_at": row.created_at.isoformat(),
            "updated_at": row.updated_at.isoformat(),
        }

    async def create_eval_dataset(
        request: Request, token: str, data: EvalDatasetCreate
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.evaluation import DatasetService

        actor = await require_eval(request, token, "ai:eval:write")
        await assert_integration_project(request, actor, data.project_id)
        async with audit_sessions(request).begin() as db:
            dataset, version = await DatasetService(audit_sessions(request)).create(
                db, data.project_id, actor.id, data.name, data.description
            )
            return {
                **_dataset_dto(dataset),
                "version_id": str(version.id),
                "version": version.version,
                "stage": version.stage,
            }

    async def list_eval_datasets(
        request: Request, token: str, project_id: UUID
    ) -> list[dict[str, Any]]:
        from verix.modules.ai_hub.models import AiEvalDataset

        actor = await require_eval(request, token, "ai:eval:read")
        await assert_integration_project(request, actor, project_id)
        async with audit_sessions(request)() as db:
            rows = await db.scalars(
                select(AiEvalDataset)
                .where(AiEvalDataset.project_id == project_id)
                .order_by(AiEvalDataset.updated_at.desc(), AiEvalDataset.id)
                .limit(100)
            )
            return [_dataset_dto(row) for row in rows]

    async def eval_dataset_detail(
        request: Request, token: str, project_id: UUID, dataset_id: UUID
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.models import AiEvalDataset, AiEvalDatasetVersion

        actor = await require_eval(request, token, "ai:eval:read")
        await assert_integration_project(request, actor, project_id)
        async with audit_sessions(request)() as db:
            dataset = await db.get(AiEvalDataset, dataset_id)
            if dataset is None or dataset.project_id != project_id:
                raise HTTPException(404)
            versions = await db.scalars(
                select(AiEvalDatasetVersion)
                .where(AiEvalDatasetVersion.dataset_id == dataset_id)
                .order_by(AiEvalDatasetVersion.version.desc())
                .limit(50)
            )
            counts: dict[str, int] = {}
            for version in versions:
                counts[str(version.id)] = int(
                    await db.scalar(
                        select(func.count())
                        .select_from(AiEvalSample)
                        .where(AiEvalSample.dataset_version_id == version.id)
                    )
                    or 0
                )
        return {
            **_dataset_dto(dataset),
            "versions": [
                {
                    "version_id": str(v.id),
                    "version": v.version,
                    "stage": v.stage,
                    "notes": v.notes,
                    "sample_count": counts.get(str(v.id), 0),
                    "created_at": v.created_at.isoformat(),
                }
                for v in versions
            ],
        }

    async def create_dataset_version(
        request: Request,
        token: str,
        project_id: UUID,
        dataset_id: UUID,
        data: EvalDatasetVersionCreate,
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.evaluation import DatasetService

        actor = await require_eval(request, token, "ai:eval:write")
        await assert_integration_project(request, actor, project_id)
        try:
            async with audit_sessions(request).begin() as db:
                version = await DatasetService(audit_sessions(request)).new_version(
                    db, project_id, dataset_id, data.notes
                )
                return {
                    "version_id": str(version.id),
                    "version": version.version,
                    "stage": version.stage,
                }
        except AiHubInvalidConfiguration as exc:
            raise HTTPException(422, detail=str(exc)) from None

    async def publish_dataset_version(
        request: Request, token: str, project_id: UUID, version_id: UUID
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.evaluation import DatasetService

        actor = await require_eval(request, token, "ai:eval:write")
        await assert_integration_project(request, actor, project_id)
        try:
            async with audit_sessions(request).begin() as db:
                version = await DatasetService(audit_sessions(request)).publish_version(
                    db, project_id, version_id
                )
                count = await db.scalar(
                    select(func.count())
                    .select_from(AiEvalSample)
                    .where(AiEvalSample.dataset_version_id == version_id)
                )
                if not count:
                    raise AiHubInvalidConfiguration("空数据集版本不能发布")
                return {
                    "version_id": str(version.id),
                    "version": version.version,
                    "stage": version.stage,
                    "sample_count": count,
                }
        except AiHubInvalidConfiguration as exc:
            raise HTTPException(422, detail=str(exc)) from None

    async def add_dataset_samples(
        request: Request,
        token: str,
        project_id: UUID,
        version_id: UUID,
        data: EvalSamplesCreate,
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.evaluation import DatasetService

        actor = await require_eval(request, token, "ai:eval:write")
        await assert_integration_project(request, actor, project_id)
        try:
            async with audit_sessions(request).begin() as db:
                created = await DatasetService(audit_sessions(request)).add_samples(
                    db, project_id, version_id, [s.model_dump() for s in data.samples]
                )
                return {"version_id": str(version_id), "created": created}
        except AiHubInvalidConfiguration as exc:
            raise HTTPException(422, detail=str(exc)) from None

    async def list_dataset_samples(
        request: Request, token: str, project_id: UUID, version_id: UUID, limit: int, offset: int
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.models import AiEvalDataset, AiEvalDatasetVersion, AiEvalSample

        actor = await require_eval(request, token, "ai:eval:read")
        await assert_integration_project(request, actor, project_id)
        limit = max(1, min(limit, 100))
        async with audit_sessions(request)() as db:
            owned = await db.scalar(
                select(AiEvalDatasetVersion.id)
                .join(AiEvalDataset, AiEvalDataset.id == AiEvalDatasetVersion.dataset_id)
                .where(
                    AiEvalDatasetVersion.id == version_id,
                    AiEvalDataset.project_id == project_id,
                )
            )
            if owned is None:
                raise HTTPException(404)
            total = await db.scalar(
                select(func.count())
                .select_from(AiEvalSample)
                .where(AiEvalSample.dataset_version_id == version_id)
            )
            rows = await db.scalars(
                select(AiEvalSample)
                .where(AiEvalSample.dataset_version_id == version_id)
                .order_by(AiEvalSample.ordinal)
                .offset(max(offset, 0))
                .limit(limit)
            )
            items = [
                {
                    "sample_id": str(row.id),
                    "ordinal": row.ordinal,
                    "name": row.name,
                    "input": row.input,
                    "reference_output": row.reference_output,
                    "expected": row.expected,
                    "category": row.category,
                    "tags": row.tags or [],
                    "source": row.source,
                    "review_status": row.review_status,
                }
                for row in rows
            ]
        return {"total": total or 0, "limit": limit, "offset": max(offset, 0), "items": items}

    async def suggest_dataset_samples(
        request: Request, token: str, project_id: UUID, capability_id: UUID
    ) -> list[dict[str, Any]]:
        from verix.modules.ai_hub.evaluation import DatasetService

        actor = await require_eval(request, token, "ai:eval:read")
        await assert_integration_project(request, actor, project_id)
        async with audit_sessions(request)() as db:
            return await DatasetService(audit_sessions(request)).suggest_from_runs(
                db, project_id, capability_id
            )

    async def create_eval_evaluator(
        request: Request, token: str, data: EvalEvaluatorCreate
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.evaluation import EvaluatorService

        actor = await require_eval(request, token, "ai:eval:write")
        await assert_integration_project(request, actor, data.project_id)
        try:
            async with audit_sessions(request).begin() as db:
                row = await EvaluatorService(audit_sessions(request)).create(
                    db, data.project_id, actor.id, data.name, data.type, data.config
                )
                return {
                    "evaluator_id": str(row.id),
                    "business_number": row.business_number,
                    "name": row.name,
                    "type": row.type,
                    "version": row.version,
                    "config": row.config,
                }
        except AiHubInvalidConfiguration as exc:
            raise HTTPException(422, detail=str(exc)) from None

    async def list_eval_evaluators(
        request: Request, token: str, project_id: UUID
    ) -> list[dict[str, Any]]:
        from verix.modules.ai_hub.models import AiEvaluator

        actor = await require_eval(request, token, "ai:eval:read")
        await assert_integration_project(request, actor, project_id)
        async with audit_sessions(request)() as db:
            rows = await db.scalars(
                select(AiEvaluator)
                .where(AiEvaluator.project_id == project_id)
                .order_by(AiEvaluator.created_at.desc())
                .limit(100)
            )
            return [
                {
                    "evaluator_id": str(row.id),
                    "business_number": row.business_number,
                    "name": row.name,
                    "type": row.type,
                    "version": row.version,
                    "enabled": row.enabled,
                    "config": row.config,
                }
                for row in rows
            ]

    def _experiment_dto(row: Any) -> dict[str, Any]:
        return {
            "experiment_id": str(row.id),
            "business_number": row.business_number,
            "project_id": str(row.project_id),
            "name": row.name,
            "capability_id": str(row.capability_id),
            "capability_version": row.capability_version,
            "dataset_version_id": str(row.dataset_version_id),
            "evaluators": row.evaluators or [],
            "repetitions": row.repetitions,
            "concurrency": row.concurrency,
            "status": row.status,
            "progress": row.progress,
            "summary": row.summary,
            "baseline_experiment_id": (
                str(row.baseline_experiment_id) if row.baseline_experiment_id else None
            ),
            "error_code": row.error_code,
            "error_message": row.error_message,
            "task_run_id": str(row.task_run_id) if row.task_run_id else None,
            "created_at": row.created_at.isoformat(),
            "finished_at": row.finished_at.isoformat() if row.finished_at else None,
        }

    async def create_eval_experiment(
        request: Request, token: str, data: EvalExperimentCreate
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.evaluation import ExperimentRequest, ExperimentService

        actor = await require_eval(request, token, "ai:eval:run")
        await assert_integration_project(request, actor, data.project_id)
        try:
            async with audit_sessions(request).begin() as db:
                experiment = await ExperimentService(audit_sessions(request)).create(
                    db,
                    ExperimentRequest(
                        project_id=data.project_id,
                        actor_id=actor.id,
                        name=data.name,
                        capability_id=data.capability_id,
                        dataset_version_id=data.dataset_version_id,
                        evaluator_ids=list(data.evaluator_ids),
                        repetitions=data.repetitions,
                        concurrency=data.concurrency,
                        baseline_experiment_id=data.baseline_experiment_id,
                    ),
                )
                task = CeleryTaskRun(kind="ai.eval", queue="maintenance", actor_id=actor.id)
                db.add(task)
                await db.flush()
                experiment.task_run_id = task.id
                await db.flush()
                await db.refresh(experiment)
                return _experiment_dto(experiment)
        except AiHubInvalidConfiguration as exc:
            raise HTTPException(422, detail=str(exc)) from None

    async def list_eval_experiments(
        request: Request, token: str, project_id: UUID, limit: int, offset: int
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.models import AiEvalExperiment

        actor = await require_eval(request, token, "ai:eval:read")
        await assert_integration_project(request, actor, project_id)
        limit = max(1, min(limit, 100))
        async with audit_sessions(request)() as db:
            total = await db.scalar(
                select(func.count())
                .select_from(AiEvalExperiment)
                .where(AiEvalExperiment.project_id == project_id)
            )
            rows = await db.scalars(
                select(AiEvalExperiment)
                .where(AiEvalExperiment.project_id == project_id)
                .order_by(AiEvalExperiment.created_at.desc(), AiEvalExperiment.id)
                .offset(max(offset, 0))
                .limit(limit)
            )
            items = [_experiment_dto(row) for row in rows]
        return {"total": total or 0, "limit": limit, "offset": max(offset, 0), "items": items}

    async def eval_experiment_detail(
        request: Request, token: str, project_id: UUID, experiment_id: UUID
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.models import AiEvalExperiment

        actor = await require_eval(request, token, "ai:eval:read")
        await assert_integration_project(request, actor, project_id)
        async with audit_sessions(request)() as db:
            row = await db.get(AiEvalExperiment, experiment_id)
            if row is None or row.project_id != project_id:
                raise HTTPException(404)
        return _experiment_dto(row)

    async def eval_experiment_results(
        request: Request,
        token: str,
        project_id: UUID,
        experiment_id: UUID,
        limit: int,
        offset: int,
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.models import AiEvalExperiment, AiEvalResult

        actor = await require_eval(request, token, "ai:eval:read")
        await assert_integration_project(request, actor, project_id)
        limit = max(1, min(limit, 100))
        async with audit_sessions(request)() as db:
            experiment = await db.get(AiEvalExperiment, experiment_id)
            if experiment is None or experiment.project_id != project_id:
                raise HTTPException(404)
            total = await db.scalar(
                select(func.count())
                .select_from(AiEvalResult)
                .where(AiEvalResult.experiment_id == experiment_id)
            )
            rows = await db.scalars(
                select(AiEvalResult)
                .where(AiEvalResult.experiment_id == experiment_id)
                .order_by(AiEvalResult.created_at, AiEvalResult.id)
                .offset(max(offset, 0))
                .limit(limit)
            )
            items = [
                {
                    "result_id": str(row.id),
                    "sample_id": str(row.sample_id),
                    "repetition": row.repetition,
                    "run_id": str(row.run_id) if row.run_id else None,
                    "status": row.status,
                    "scores": row.scores,
                    "reasons": row.reasons,
                    "output": row.output,
                    "duration_ms": row.duration_ms,
                    "usage": row.usage,
                    "created_at": row.created_at.isoformat(),
                }
                for row in rows
            ]
        return {"total": total or 0, "limit": limit, "offset": max(offset, 0), "items": items}

    async def cancel_eval_experiment(
        request: Request, token: str, project_id: UUID, experiment_id: UUID
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.models import AiEvalExperiment, ExperimentStatus

        actor = await require_eval(request, token, "ai:eval:run")
        await assert_integration_project(request, actor, project_id)
        terminal = {
            ExperimentStatus.SUCCEEDED,
            ExperimentStatus.FAILED,
            ExperimentStatus.CANCELLED,
            ExperimentStatus.TIMED_OUT,
        }
        async with audit_sessions(request).begin() as db:
            row = await db.get(AiEvalExperiment, experiment_id, with_for_update=True)
            if row is None or row.project_id != project_id:
                raise HTTPException(404)
            if row.status not in terminal:
                row.status = (
                    ExperimentStatus.CANCELLED
                    if row.status == ExperimentStatus.QUEUED
                    else ExperimentStatus.CANCEL_REQUESTED
                )
                if row.task_run_id is not None:
                    task = await db.get(CeleryTaskRun, row.task_run_id, with_for_update=True)
                    if task is not None and task.status in ("queued", "running"):
                        task.status = (
                            TaskStatus.CANCELLED if task.status == "queued" else "cancel_requested"
                        )
                        task.cancel_requested_at = datetime.now(UTC)
                await db.flush()
            await db.refresh(row)
            return _experiment_dto(row)

    async def compare_eval_experiments(
        request: Request, token: str, project_id: UUID, baseline_id: UUID, candidate_id: UUID
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.evaluation import compare_experiments

        actor = await require_eval(request, token, "ai:eval:read")
        await assert_integration_project(request, actor, project_id)
        try:
            async with audit_sessions(request)() as db:
                return await compare_experiments(db, project_id, baseline_id, candidate_id)
        except AiHubInvalidConfiguration as exc:
            raise HTTPException(422, detail=str(exc)) from None

    async def upsert_quality_policy(
        request: Request, token: str, data: EvalPolicyUpsert
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.evaluation import QualityGate

        actor = await require_eval(request, token, "ai:quality:manage")
        await assert_integration_project(request, actor, data.project_id)
        try:
            async with audit_sessions(request).begin() as db:
                row = await QualityGate(audit_sessions(request)).upsert_policy(
                    db,
                    data.project_id,
                    data.capability_id,
                    actor.id,
                    enabled=data.enabled,
                    min_pass_rate=data.min_pass_rate,
                    required_evaluators=list(data.required_evaluators),
                    max_regression=data.max_regression,
                    require_human=data.require_human,
                )
                return {
                    "policy_id": str(row.id),
                    "business_number": row.business_number,
                    "capability_id": str(row.capability_id),
                    "enabled": row.enabled,
                    "min_pass_rate": row.min_pass_rate,
                    "required_evaluators": row.required_evaluators,
                    "max_regression": row.max_regression,
                    "require_human": row.require_human,
                    "version": row.version,
                }
        except AiHubInvalidConfiguration as exc:
            raise HTTPException(422, detail=str(exc)) from None

    async def get_quality_policy(
        request: Request, token: str, project_id: UUID, capability_id: UUID
    ) -> dict[str, Any] | None:
        from verix.modules.ai_hub.evaluation import QualityGate

        actor = await require_eval(request, token, "ai:quality:read")
        await assert_integration_project(request, actor, project_id)
        async with audit_sessions(request)() as db:
            row = await QualityGate(audit_sessions(request)).policy(db, project_id, capability_id)
        if row is None:
            return None
        return {
            "policy_id": str(row.id),
            "business_number": row.business_number,
            "capability_id": str(row.capability_id),
            "enabled": row.enabled,
            "min_pass_rate": row.min_pass_rate,
            "required_evaluators": row.required_evaluators,
            "max_regression": row.max_regression,
            "require_human": row.require_human,
            "version": row.version,
        }

    async def run_quality_check(
        request: Request, token: str, data: EvalQualityCheckRequest
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.evaluation import QualityGate

        actor = await require_eval(request, token, "ai:eval:read")
        await assert_integration_project(request, actor, data.project_id)
        async with audit_sessions(request).begin() as db:
            return await QualityGate(audit_sessions(request)).evaluate(
                db,
                data.project_id,
                data.capability_id,
                data.experiment_id,
                actor_id=actor.id,
                model_resource_id=data.model_resource_id,
            )

    async def review_eval_result(
        request: Request, token: str, result_id: UUID, data: Any
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.evaluation import submit_human_review

        actor = await require_eval(request, token, "ai:eval:review")
        await assert_integration_project(request, actor, data.project_id)
        try:
            return await submit_human_review(
                audit_sessions(request),
                project_id=data.project_id,
                actor_id=actor.id,
                result_id=result_id,
                verdict=data.verdict,
                score=data.score,
                reason=data.reason,
            )
        except AiHubInvalidConfiguration as exc:
            raise HTTPException(422, detail=str(exc)) from None

    async def eval_run_stats(
        request: Request, token: str, project_id: UUID, window: str
    ) -> dict[str, Any]:
        """从实际授权数据聚合（不受分页/截断影响）。"""
        from datetime import timedelta

        from verix.modules.ai_hub.models import AiBuilderRun, AiRun

        actor = await require_eval(request, token, "ai:eval:read")
        await assert_integration_project(request, actor, project_id)
        days = {"1d": 1, "7d": 7, "30d": 30, "90d": 90}.get(window, 7)
        since = datetime.now(UTC) - timedelta(days=days)
        async with audit_sessions(request)() as db:
            total = (
                await db.scalar(
                    select(func.count())
                    .select_from(AiRun)
                    .where(AiRun.project_id == project_id, AiRun.created_at >= since)
                )
                or 0
            )
            by_status = await db.execute(
                select(AiRun.status, func.count())
                .where(AiRun.project_id == project_id, AiRun.created_at >= since)
                .group_by(AiRun.status)
            )
            status_rows = {status: count for status, count in by_status}
            errors = await db.execute(
                select(AiRun.error_code, func.count())
                .where(
                    AiRun.project_id == project_id,
                    AiRun.created_at >= since,
                    AiRun.error_code.is_not(None),
                )
                .group_by(AiRun.error_code)
            )
            tokens = (
                await db.execute(
                    select(
                        func.count(AiRun.usage["input_tokens"].astext),
                        func.sum(func.cast(AiRun.usage["input_tokens"].astext, sa.Integer)),
                        func.sum(func.cast(AiRun.usage["output_tokens"].astext, sa.Integer)),
                    ).where(AiRun.project_id == project_id, AiRun.created_at >= since)
                )
            ).one()
            durations = await db.scalar(
                select(func.avg(func.cast(AiRun.usage["duration_ms"].astext, sa.Float))).where(
                    AiRun.project_id == project_id, AiRun.created_at >= since
                )
            )
            builder_total = (
                await db.scalar(
                    select(func.count())
                    .select_from(AiBuilderRun)
                    .where(AiBuilderRun.project_id == project_id, AiBuilderRun.created_at >= since)
                )
                or 0
            )
            cost_known = (
                await db.scalar(
                    select(func.count())
                    .select_from(AiRun)
                    .where(
                        AiRun.project_id == project_id,
                        AiRun.created_at >= since,
                        AiRun.usage["cost_known"].astext == "true",
                    )
                )
                or 0
            )
        succeeded = status_rows.get("succeeded", 0)
        failed = status_rows.get("failed", 0)
        return {
            "window": window,
            "since": since.isoformat(),
            "runs": {
                "total": total,
                "by_status": status_rows,
                "success_rate": round(succeeded / total, 4) if total else None,
                "failure_rate": round(failed / total, 4) if total else None,
            },
            "builder_runs": {"total": builder_total},
            "errors": {code: count for code, count in errors},
            "tokens": {
                "known_runs": int(tokens[0] or 0),
                "input": tokens[1],
                "output": tokens[2],
                "unknown_policy": "Token 未知记为 null，不记为 0",
            },
            "duration_ms_avg": float(durations) if durations is not None else None,
            "cost": {
                "confirmed_runs": cost_known,
                "cost_known": cost_known > 0,
                "note": "未确认成本返回 unknown，不使用硬编码价格估算",
            },
        }

    async def builder_evidence(
        request: Request, token: str, workspace_id: UUID, data: Any
    ) -> dict[str, Any]:
        from verix.modules.ai_hub.models import AiBuilderMessage

        actor = await require_integration(request, token, "ai:scene:read")
        async with audit_sessions(request).begin() as db:
            workspace = await db.get(AiBuilderWorkspace, workspace_id, with_for_update=True)
            if workspace is None or workspace.project_id != data.project_id:
                raise HTTPException(404)
            await _assert_project(request, actor, data.project_id)
            content = (
                "评测证据（真实结果）："
                f"实验 {data.experiment_id}，样本 {data.sample_id or '全部失败样本'}。"
                f"失败状态 {data.result_status}；原因：{data.reason or '见评测结果'}。"
                "请基于该证据分析原因并修改草稿，不要降低评测标准，不要发布。"
            )
            db.add(
                AiBuilderMessage(
                    workspace_id=workspace_id,
                    role="user",
                    content=content[:20000],
                    builder_run_id=None,
                    metadata_={
                        "evidence": {
                            "experiment_id": str(data.experiment_id),
                            "sample_id": str(data.sample_id) if data.sample_id else None,
                            "result_status": data.result_status,
                            "run_id": str(data.run_id) if data.run_id else None,
                            "reason": data.reason,
                        }
                    },
                )
            )
            await db.flush()
        return {"workspace_id": str(workspace_id), "attached": True}

    async def audit_response(scope: Scope, status: int) -> None:
        if status < 400 or (current_context().handled and status < 500):
            return
        route = scope.get("route")
        path: object = getattr(route, "path", None)
        if not isinstance(path, str):
            return
        path = path.removeprefix(API_V1_PREFIX)
        event = ROUTES.get((str(scope.get("method")), path))
        if event is None:
            if status not in (401, 403) or not path.startswith(
                ("/identity/", "/system/", "/audit/", "/tasks", "/projects", "/ai")
            ):
                return
            event = ACCESS
        outcome = Outcome.DENIED if status in (401, 403, 429) else Outcome.FAILURE
        request = Request(scope)
        resource = None
        for name in ("user_id", "role_id", "session_id", "event_id", "task_id", "project_id"):
            value: object = request.path_params.get(name)
            if isinstance(value, str):
                try:
                    resource = UUID(value)
                except ValueError:
                    pass
                break
        await independent_event(
            audit_sessions(request),
            event,
            outcome,
            status_code=status,
            resource_id=resource,
        )

    app = FastAPI(
        title="VERIX API",
        version=API_VERSION,
        lifespan=lifespan,
        openapi_url="/openapi.json" if development else None,
        docs_url="/docs" if development else None,
        redoc_url=None,
        responses={422: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    )
    app.add_middleware(RequestContextMiddleware, audit_response=audit_response)
    app.add_exception_handler(HTTPException, handle_http_error)
    app.add_exception_handler(RequestValidationError, handle_validation_error)
    for error in RBAC_ERRORS:
        app.add_exception_handler(error, handle_rbac_error)
    manifests = resolve_modules(
        (
            ModuleManifest(
                "identity",
                dependencies=("audit",),
                routers=(
                    rbac_router(get_rbac, lambda: catalog),
                    accounts_router(get_accounts, config.auth_origin),
                    identity_router(get_identity, config.auth_origin),
                ),
                permissions=tuple(
                    code for code in Permission if code.startswith(("role:", "user:"))
                )
                + (Permission.FRONTEND_ASSET_READ, Permission.PERMISSION_READ),
            ),
            ModuleManifest(
                "audit",
                routers=(audit_router(audit_sessions, authorize_audit),),
                permissions=(Permission.AUDIT_READ, Permission.AUDIT_EXPORT),
            ),
            ModuleManifest(
                "tasks",
                dependencies=("identity", "audit"),
                routers=(
                    task_router(
                        audit_sessions,
                        require_task,
                        allow_task_stream,
                        mutate_task,
                        task_service_health,
                    ),
                ),
                permissions=tuple(code for code in Permission if code.startswith("task:")),
            ),
            ModuleManifest(
                "projects",
                dependencies=("identity", "audit"),
                routers=(project_router(get_projects, require_project_read, mutate_project),),
                permissions=(Permission.PROJECT_READ, Permission.PROJECT_CREATE),
            ),
            ModuleManifest(
                "ai_hub",
                dependencies=("identity", "audit", "projects"),
                routers=(
                    ai_router(
                        audit_sessions,
                        get_ai_assets,
                        get_ai_capabilities,
                        get_ai_resources,
                        get_ai_runs,
                        require_ai_project,
                        mutate_ai_project,
                        submit_ai_run,
                        cancel_ai_run,
                        build_ai_event_stream,
                        require_private_network,
                    ),
                ),
                permissions=tuple(
                    code
                    for code in Permission
                    if str(code).startswith("ai:")
                    and code
                    not in (
                        Permission.AI_BUILDER_USE,
                        Permission.AI_SCENE_READ,
                        Permission.AI_SCENE_BIND,
                        Permission.AI_SCENE_EXECUTE,
                        Permission.AI_CANDIDATE_READ,
                        Permission.AI_CANDIDATE_ADOPT,
                        Permission.AI_FEEDBACK_WRITE,
                        Permission.AI_EVAL_READ,
                        Permission.AI_EVAL_WRITE,
                        Permission.AI_EVAL_RUN,
                        Permission.AI_EVAL_REVIEW,
                        Permission.AI_QUALITY_READ,
                        Permission.AI_QUALITY_MANAGE,
                    )
                ),
            ),
            ModuleManifest(
                "ai_builder",
                dependencies=("identity", "audit", "projects", "ai_hub"),
                routers=(
                    builder_router(
                        audit_sessions,
                        require_workspace_dto,
                        create_builder_workspace,
                        list_builder_workspaces,
                        update_builder_workspace,
                        submit_builder_build,
                        cancel_builder_run,
                        build_builder_event_stream,
                        require_builder_run,
                        builder_evidence,
                    ),
                ),
                permissions=(Permission.AI_BUILDER_USE,),
            ),
            ModuleManifest(
                "ai_integration",
                dependencies=("identity", "audit", "projects", "ai_hub"),
                routers=(
                    integration_router(
                        audit_sessions,
                        require_integration,
                        list_integration_scenes,
                        list_scene_capabilities,
                        bind_scene,
                        get_scene_binding,
                        execute_scene,
                        get_candidate,
                        adopt_candidate,
                        reject_candidate,
                        submit_integration_feedback,
                        trace_business_object,
                    ),
                ),
                permissions=(
                    Permission.AI_SCENE_READ,
                    Permission.AI_SCENE_BIND,
                    Permission.AI_SCENE_EXECUTE,
                    Permission.AI_CANDIDATE_READ,
                    Permission.AI_CANDIDATE_ADOPT,
                    Permission.AI_FEEDBACK_WRITE,
                ),
            ),
            ModuleManifest(
                "ai_evaluation",
                dependencies=("identity", "audit", "projects", "ai_hub"),
                routers=(
                    evaluation_router(
                        audit_sessions,
                        require_eval,
                        assert_integration_project,
                        create_eval_dataset,
                        list_eval_datasets,
                        eval_dataset_detail,
                        create_dataset_version,
                        publish_dataset_version,
                        add_dataset_samples,
                        list_dataset_samples,
                        suggest_dataset_samples,
                        create_eval_evaluator,
                        list_eval_evaluators,
                        create_eval_experiment,
                        list_eval_experiments,
                        eval_experiment_detail,
                        eval_experiment_results,
                        cancel_eval_experiment,
                        compare_eval_experiments,
                        upsert_quality_policy,
                        get_quality_policy,
                        run_quality_check,
                        eval_run_stats,
                        review_eval_result,
                    ),
                ),
                permissions=(
                    Permission.AI_EVAL_READ,
                    Permission.AI_EVAL_WRITE,
                    Permission.AI_EVAL_RUN,
                    Permission.AI_EVAL_REVIEW,
                    Permission.AI_QUALITY_READ,
                    Permission.AI_QUALITY_MANAGE,
                ),
            ),
            ModuleManifest(
                "system",
                dependencies=("identity", "audit"),
                routers=(
                    configuration_router(
                        get_configuration,
                        require_config_read,
                        update_configuration,
                        require_system,
                        version("verix"),
                        API_VERSION,
                    ),
                    system_router(readiness, require_system, can_read_system),
                ),
                permissions=(
                    Permission.SYSTEM_READ,
                    Permission.CONFIG_READ,
                    Permission.CONFIG_UPDATE,
                ),
            ),
        )
    )
    declared = {code for manifest in manifests for code in manifest.permissions}
    if declared != set(Permission):
        raise ValueError("Module permissions must match the identity permission catalog")
    catalog = tuple(code for code in Permission if code in declared)
    app.state.module_manifests = manifests
    for manifest in manifests:
        for router in manifest.routers:
            app.include_router(router, prefix=API_V1_PREFIX)
    app.include_router(health_router(readiness))
    return app
