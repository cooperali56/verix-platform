from asyncio import gather
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from importlib.metadata import version
from typing import cast
from uuid import UUID

import structlog
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from redis.exceptions import RedisError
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
from verix.modules.projects.public import ProjectAccess, Projects
from verix.modules.system.api import health_router, system_router
from verix.modules.system.application import Dependencies, Readiness
from verix.modules.system.config_api import ConfigUpdate, configuration_router
from verix.modules.system.configuration import ConfigurationService
from verix.modules.system.registry import Configuration
from verix.modules.tasks.api import Action, task_router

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
            try:
                log.info("backend_started")
                yield
            finally:
                del app.state.configuration
                del app.state.accounts
                del app.state.projects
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
                ("/identity/", "/system/", "/audit/", "/tasks", "/projects")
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
