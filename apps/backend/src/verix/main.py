from asyncio import gather, sleep
from collections.abc import AsyncGenerator, AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from importlib.metadata import version
from typing import Any, cast
from uuid import UUID, uuid4

import structlog
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.sse import ServerSentEvent
from redis.exceptions import RedisError
from sqlalchemy import select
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
from verix.modules.ai_hub.contracts import (
    CapabilityMissing as AiCapabilityMissing,
)
from verix.modules.ai_hub.contracts import (
    NotPublished as AiNotPublished,
)
from verix.modules.ai_hub.contracts import (
    Run as AiRun,
)
from verix.modules.ai_hub.models import AiRun as AiRunModel
from verix.modules.ai_hub.models import AiRunEvent, RunStatus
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
                permissions=tuple(code for code in Permission if str(code).startswith("ai:")),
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
