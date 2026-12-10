"""AI Hub HTTP 路由：资产、Capability、资源、Run。

所有只读操作通过注入的 async_sessionmaker 获取 Session，遵循 VERIX 现有模块风格。
"""

from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import AbstractAsyncContextManager
from typing import Annotated, Any, cast
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.sse import EventSourceResponse
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from verix.core.errors import ErrorResponse
from verix.core.http_auth import Token

from .application import AssetService, CapabilityService, ResourceService, RunService
from .contracts import (
    Asset,
    AssetMissing,
    AssetVersion,
    Capability,
    CapabilityMissing,
    CapabilityVersion,
    DependencyUnresolved,
    InvalidConfiguration,
    NotPublished,
    Resource,
    ResourceConflict,
    ResourceMissing,
    ResourceTestResult,
    Run,
    RunMissing,
    ScriptExecutionDenied,
)

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)]


class AssetCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    type: str = Field(max_length=32)
    name: Name
    description: (
        Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None
    ) = None
    config: dict[str, Any] = Field(default_factory=dict)


class AssetDraft(BaseModel):
    model_config = ConfigDict(extra="forbid")
    config: dict[str, Any] = Field(default_factory=dict)
    notes: Description | None = None


class AssetUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Name | None = None
    description: Description | None = None
    tags: dict[str, Any] | None = None
    enabled: bool | None = None
    status: str | None = Field(default=None, max_length=20)


class AssetPublish(BaseModel):
    model_config = ConfigDict(extra="forbid")
    notes: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None = None


class SkillImport(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    name: Name
    description: (
        Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None
    ) = None
    skill_content: str = Field(min_length=1)
    references: dict[str, str] = Field(default_factory=dict)
    scripts: dict[str, str] = Field(default_factory=dict)


class CapabilityCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    name: Name
    description: (
        Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None
    ) = None
    execution_type: str = Field(max_length=32)
    input_schema: dict[str, Any] = Field(default_factory=dict)
    output_schema: dict[str, Any] = Field(default_factory=dict)
    asset_id: UUID | None = None


class CapabilityPublish(BaseModel):
    model_config = ConfigDict(extra="forbid")
    model_resource_id: UUID | None = None


class CapabilityUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Name | None = None
    description: Description | None = None
    input_schema: dict[str, Any] | None = None
    output_schema: dict[str, Any] | None = None
    asset_id: UUID | None = None
    enabled: bool | None = None
    status: str | None = Field(default=None, max_length=20)


class ResourceCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    type: str = Field(max_length=32)
    name: Name
    description: Description | None = None
    config: dict[str, Any] = Field(default_factory=dict)


class ResourceUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Name | None = None
    description: Description | None = None
    config: dict[str, Any] | None = None
    enabled: bool | None = None


class RunSubmit(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    capability_id: UUID
    provider: str = Field(default="agno", max_length=32)
    input: dict[str, Any] = Field(default_factory=dict)


def _http_error(exc: Exception) -> HTTPException:
    if isinstance(exc, (AssetMissing, CapabilityMissing, ResourceMissing, RunMissing)):
        status = 404
    elif isinstance(exc, (NotPublished, ResourceConflict)):
        status = 409
    elif isinstance(exc, (InvalidConfiguration, DependencyUnresolved, ScriptExecutionDenied)):
        status = 422
    else:
        status = 500
    return HTTPException(status, detail=str(exc) or type(exc).__name__)


def _patch_fields(data: BaseModel, non_null: tuple[str, ...]) -> dict[str, Any]:
    fields: dict[str, Any] = {}
    for key in data.model_fields_set:
        value = getattr(data, key)
        if key in non_null and value is None:
            raise HTTPException(422, detail=f"{key} 不能为空")
        fields[key] = value
    return fields


def ai_router(
    sessions_for: Callable[[Request], async_sessionmaker[AsyncSession]],
    asset_service_for: Callable[[Request], AssetService],
    capability_service_for: Callable[[Request], CapabilityService],
    resource_service_for: Callable[[Request], ResourceService],
    run_service_for: Callable[[Request], RunService],
    require_project: Callable[[Request, str, str, UUID], Awaitable[UUID]],
    mutate_project: Callable[
        [Request, str, str, UUID], AbstractAsyncContextManager[tuple[AsyncSession, UUID]]
    ],
    submit_run: Callable[[Request, str, RunSubmit], Awaitable[Run]],
    cancel_run_handler: Callable[[Request, str, UUID, UUID], Awaitable[Run]],
    build_event_stream: Callable[[Request, UUID, UUID, int], AsyncIterator[Any]],
    require_private_network: Callable[[Request, str], Awaitable[None]],
) -> APIRouter:
    router = APIRouter(
        prefix="/ai",
        tags=["ai-hub"],
        responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}},
    )

    # ------------------------------------------------------------------ Assets
    @router.post("/assets", status_code=201)
    async def create_asset(request: Request, token: Token, data: AssetCreate) -> Asset:
        if data.config.get("allow_private_network"):
            await require_private_network(request, token)
        async with mutate_project(request, token, "ai:asset:write", data.project_id) as (
            db,
            _actor,
        ):
            try:
                return await asset_service_for(request).create(
                    db, data.project_id, _actor, data.type, data.name, data.description, data.config
                )
            except (InvalidConfiguration, ResourceConflict, ScriptExecutionDenied) as exc:
                raise _http_error(exc) from None

    @router.get("/assets")
    async def list_assets(
        request: Request,
        token: Token,
        project_id: UUID,
        type: str | None = None,
        status: str | None = None,
        q: str | None = None,
        enabled: bool | None = None,
        limit: Annotated[int | None, Query(ge=1, le=200)] = None,
        offset: Annotated[int, Query(ge=0)] = 0,
    ) -> list[Asset]:
        await require_project(request, token, "ai:asset:read", project_id)
        async with sessions_for(request)() as db:
            return await asset_service_for(request).list(
                db,
                project_id,
                type,
                status=status,
                q=q,
                enabled=enabled,
                limit=limit,
                offset=offset,
            )

    @router.get("/assets/{asset_id}")
    async def get_asset(request: Request, token: Token, project_id: UUID, asset_id: UUID) -> Asset:
        await require_project(request, token, "ai:asset:read", project_id)
        async with sessions_for(request)() as db:
            try:
                return await asset_service_for(request).get(db, project_id, asset_id)
            except AssetMissing as exc:
                raise _http_error(exc) from None

    @router.patch("/assets/{asset_id}")
    async def update_asset(
        request: Request, token: Token, project_id: UUID, asset_id: UUID, data: AssetUpdate
    ) -> Asset:
        updates = _patch_fields(data, ("name", "tags", "enabled", "status"))
        async with mutate_project(request, token, "ai:asset:write", project_id) as (db, _actor):
            try:
                return await asset_service_for(request).update(db, project_id, asset_id, **updates)
            except (AssetMissing, ResourceConflict, InvalidConfiguration) as exc:
                raise _http_error(exc) from None

    @router.delete("/assets/{asset_id}", status_code=204)
    async def delete_asset(
        request: Request, token: Token, project_id: UUID, asset_id: UUID
    ) -> None:
        async with mutate_project(request, token, "ai:asset:write", project_id) as (db, _actor):
            try:
                await asset_service_for(request).delete(db, project_id, asset_id)
            except (AssetMissing, ResourceConflict) as exc:
                raise _http_error(exc) from None

    @router.put("/assets/{asset_id}/draft")
    async def save_draft(
        request: Request, token: Token, project_id: UUID, asset_id: UUID, data: AssetDraft
    ) -> AssetVersion:
        if data.config.get("allow_private_network"):
            await require_private_network(request, token)
        async with mutate_project(request, token, "ai:asset:write", project_id) as (db, _actor):
            try:
                return await asset_service_for(request).save_draft(
                    db, project_id, asset_id, data.config, data.notes
                )
            except (AssetMissing, InvalidConfiguration, ScriptExecutionDenied) as exc:
                raise _http_error(exc) from None

    @router.post("/assets/{asset_id}/publish")
    async def publish_asset(
        request: Request, token: Token, project_id: UUID, asset_id: UUID, data: AssetPublish
    ) -> AssetVersion:
        async with mutate_project(request, token, "ai:asset:write", project_id) as (db, _actor):
            try:
                return await asset_service_for(request).publish(
                    db, project_id, asset_id, data.notes
                )
            except AssetMissing as exc:
                raise _http_error(exc) from None

    @router.get("/assets/{asset_id}/versions")
    async def list_versions(
        request: Request, token: Token, project_id: UUID, asset_id: UUID
    ) -> list[AssetVersion]:
        await require_project(request, token, "ai:asset:read", project_id)
        async with sessions_for(request)() as db:
            try:
                return await asset_service_for(request).versions(
                    db, asset_id, project_id=project_id
                )
            except AssetMissing as exc:
                raise _http_error(exc) from None

    @router.post("/assets/import-skill", status_code=201)
    async def import_skill(request: Request, token: Token, data: SkillImport) -> Asset:
        config = {
            "instructions": data.skill_content,
            "references": data.references,
            "scripts": data.scripts,
        }
        async with mutate_project(request, token, "ai:asset:write", data.project_id) as (
            db,
            _actor,
        ):
            try:
                return await asset_service_for(request).create(
                    db, data.project_id, _actor, "skill", data.name, data.description, config
                )
            except (InvalidConfiguration, ResourceConflict, ScriptExecutionDenied) as exc:
                raise _http_error(exc) from None

    # ------------------------------------------------------------- Capabilities
    @router.post("/capabilities", status_code=201)
    async def create_capability(
        request: Request, token: Token, data: CapabilityCreate
    ) -> Capability:
        async with mutate_project(request, token, "ai:capability:publish", data.project_id) as (
            db,
            _actor,
        ):
            try:
                return await capability_service_for(request).create(
                    db,
                    data.project_id,
                    _actor,
                    data.name,
                    data.description,
                    data.execution_type,
                    data.input_schema,
                    data.output_schema,
                    data.asset_id,
                )
            except (InvalidConfiguration, ResourceConflict) as exc:
                raise _http_error(exc) from None

    @router.get("/capabilities")
    async def list_capabilities(
        request: Request,
        token: Token,
        project_id: UUID,
        execution_type: str | None = None,
        status: str | None = None,
        q: str | None = None,
        enabled: bool | None = None,
        limit: Annotated[int | None, Query(ge=1, le=200)] = None,
        offset: Annotated[int, Query(ge=0)] = 0,
    ) -> list[Capability]:
        await require_project(request, token, "ai:capability:read", project_id)
        async with sessions_for(request)() as db:
            return await capability_service_for(request).list(
                db,
                project_id,
                execution_type=execution_type,
                status=status,
                q=q,
                enabled=enabled,
                limit=limit,
                offset=offset,
            )

    @router.get("/capabilities/{capability_id}")
    async def get_capability(
        request: Request, token: Token, project_id: UUID, capability_id: UUID
    ) -> Capability:
        await require_project(request, token, "ai:capability:read", project_id)
        async with sessions_for(request)() as db:
            try:
                return await capability_service_for(request).get(db, project_id, capability_id)
            except CapabilityMissing as exc:
                raise _http_error(exc) from None

    @router.get("/capabilities/{capability_id}/versions")
    async def list_capability_versions(
        request: Request, token: Token, project_id: UUID, capability_id: UUID
    ) -> list[CapabilityVersion]:
        await require_project(request, token, "ai:capability:read", project_id)
        async with sessions_for(request)() as db:
            try:
                return await capability_service_for(request).versions(db, project_id, capability_id)
            except CapabilityMissing as exc:
                raise _http_error(exc) from None

    @router.patch("/capabilities/{capability_id}")
    async def update_capability(
        request: Request,
        token: Token,
        project_id: UUID,
        capability_id: UUID,
        data: CapabilityUpdate,
    ) -> Capability:
        updates = _patch_fields(
            data, ("name", "input_schema", "output_schema", "enabled", "status")
        )
        async with mutate_project(request, token, "ai:capability:publish", project_id) as (
            db,
            _actor,
        ):
            try:
                return await capability_service_for(request).update(
                    db, project_id, capability_id, **updates
                )
            except (CapabilityMissing, ResourceConflict, InvalidConfiguration) as exc:
                raise _http_error(exc) from None

    @router.delete("/capabilities/{capability_id}", status_code=204)
    async def delete_capability(
        request: Request, token: Token, project_id: UUID, capability_id: UUID
    ) -> None:
        async with mutate_project(request, token, "ai:capability:publish", project_id) as (
            db,
            _actor,
        ):
            try:
                await capability_service_for(request).delete(db, project_id, capability_id)
            except (CapabilityMissing, ResourceConflict) as exc:
                raise _http_error(exc) from None

    @router.post("/capabilities/{capability_id}/publish")
    async def publish_capability(
        request: Request,
        token: Token,
        project_id: UUID,
        capability_id: UUID,
        data: CapabilityPublish,
    ) -> CapabilityVersion:
        async with mutate_project(request, token, "ai:capability:publish", project_id) as (
            db,
            _actor,
        ):
            try:
                # 质量门禁：仅在项目启用策略时生效，保持既有发布行为兼容
                from .evaluation import QualityGate

                await QualityGate(sessions_for(request)).verify_for_publish(
                    db, project_id, capability_id, data.model_resource_id
                )
                return await capability_service_for(request).publish(
                    db,
                    project_id,
                    capability_id,
                    data.model_resource_id,
                    asset_service_for(request),
                    resource_service_for(request),
                )
            except (
                CapabilityMissing,
                NotPublished,
                DependencyUnresolved,
                InvalidConfiguration,
            ) as exc:
                raise _http_error(exc) from None

    # ---------------------------------------------------------------- Resources
    @router.post("/resources", status_code=201)
    async def create_resource(request: Request, token: Token, data: ResourceCreate) -> Resource:
        if "api_key" in data.config:
            raise HTTPException(422, "凭据必须以 api_key_env 引用环境变量，禁止明文 api_key")
        if data.config.get("allow_private_network"):
            await require_private_network(request, token)
        async with mutate_project(request, token, "ai:resource:write", data.project_id) as (
            db,
            _actor,
        ):
            try:
                return await resource_service_for(request).create(
                    db, data.project_id, _actor, data.type, data.name, data.description, data.config
                )
            except (InvalidConfiguration, ResourceConflict) as exc:
                raise _http_error(exc) from None

    @router.get("/resources")
    async def list_resources(
        request: Request,
        token: Token,
        project_id: UUID,
        type: str | None = None,
        q: str | None = None,
        enabled: bool | None = None,
        limit: Annotated[int | None, Query(ge=1, le=200)] = None,
        offset: Annotated[int, Query(ge=0)] = 0,
    ) -> list[Resource]:
        await require_project(request, token, "ai:resource:read", project_id)
        async with sessions_for(request)() as db:
            return await resource_service_for(request).list(
                db,
                project_id,
                type,
                q=q,
                enabled=enabled,
                limit=limit,
                offset=offset,
            )

    @router.get("/resources/{resource_id}")
    async def get_resource(
        request: Request, token: Token, project_id: UUID, resource_id: UUID
    ) -> Resource:
        await require_project(request, token, "ai:resource:read", project_id)
        async with sessions_for(request)() as db:
            try:
                return await resource_service_for(request).get(db, project_id, resource_id)
            except ResourceMissing as exc:
                raise _http_error(exc) from None

    @router.patch("/resources/{resource_id}")
    async def update_resource(
        request: Request,
        token: Token,
        project_id: UUID,
        resource_id: UUID,
        data: ResourceUpdate,
    ) -> Resource:
        updates = _patch_fields(data, ("name", "config", "enabled"))
        config_raw = updates.get("config")
        if isinstance(config_raw, dict):
            config = cast(dict[str, Any], config_raw)
            if "api_key" in config:
                raise HTTPException(422, "凭据必须以 api_key_env 引用环境变量，禁止明文 api_key")
            if config.get("allow_private_network"):
                await require_private_network(request, token)
        async with mutate_project(request, token, "ai:resource:write", project_id) as (db, _actor):
            try:
                return await resource_service_for(request).update(
                    db, project_id, resource_id, **updates
                )
            except (ResourceMissing, ResourceConflict, InvalidConfiguration) as exc:
                raise _http_error(exc) from None

    @router.delete("/resources/{resource_id}", status_code=204)
    async def delete_resource(
        request: Request, token: Token, project_id: UUID, resource_id: UUID
    ) -> None:
        async with mutate_project(request, token, "ai:resource:write", project_id) as (db, _actor):
            try:
                await resource_service_for(request).delete(db, project_id, resource_id)
            except (ResourceMissing, ResourceConflict) as exc:
                raise _http_error(exc) from None

    @router.post("/resources/{resource_id}/test")
    async def test_resource(
        request: Request, token: Token, project_id: UUID, resource_id: UUID
    ) -> ResourceTestResult:
        await require_project(request, token, "ai:resource:write", project_id)
        async with sessions_for(request)() as db:
            try:
                return await resource_service_for(request).test_connection(
                    db, project_id, resource_id
                )
            except ResourceMissing as exc:
                raise _http_error(exc) from None

    # --------------------------------------------------------------------- Runs
    @router.post("/runs", status_code=202)
    async def submit(request: Request, token: Token, data: RunSubmit) -> Run:
        return await submit_run(request, token, data)

    @router.get("/runs")
    async def list_runs(
        request: Request,
        token: Token,
        project_id: UUID,
        capability_id: UUID | None = None,
        status: str | None = None,
        limit: Annotated[int, Query(ge=1, le=200)] = 100,
        offset: Annotated[int, Query(ge=0)] = 0,
    ) -> list[Run]:
        await require_project(request, token, "ai:run:read", project_id)
        async with sessions_for(request)() as db:
            return await run_service_for(request).list(
                db,
                project_id,
                capability_id,
                status=status,
                limit=limit,
                offset=offset,
            )

    @router.get("/runs/{run_id}")
    async def get_run(request: Request, token: Token, project_id: UUID, run_id: UUID) -> Run:
        await require_project(request, token, "ai:run:read", project_id)
        async with sessions_for(request)() as db:
            try:
                return await run_service_for(request).get(db, project_id, run_id)
            except RunMissing as exc:
                raise _http_error(exc) from None

    @router.post("/runs/{run_id}/cancel")
    async def cancel_run(request: Request, token: Token, project_id: UUID, run_id: UUID) -> Run:
        """请求取消 AI Run：排队任务立即取消，运行中任务进入 cancel_requested。"""
        return await cancel_run_handler(request, token, project_id, run_id)

    async def authorize_events(request: Request, token: Token, project_id: UUID) -> None:
        """SSE 授权必须在响应头下发前完成，否则流内异常无法返回 403。"""
        await require_project(request, token, "ai:run:read", project_id)

    @router.get("/runs/{run_id}/events", response_class=EventSourceResponse)
    async def run_events(
        request: Request,
        project_id: UUID,
        run_id: UUID,
        _authorized: Annotated[None, Depends(authorize_events)],
        after: int = 0,
    ) -> AsyncIterator[Any]:
        """SSE 订阅：回放持久化事件 + 轮询至终态；不重复执行任务。"""
        async for event in build_event_stream(request, project_id, run_id, after):
            yield event

    @router.get("/assets/{asset_id}/export")
    async def export_skill(
        request: Request, token: Token, project_id: UUID, asset_id: UUID
    ) -> dict[str, Any]:
        """导出 Skill 标准文件包（SKILL.md + references + scripts）。"""
        await require_project(request, token, "ai:asset:read", project_id)
        async with sessions_for(request)() as db:
            try:
                asset = await asset_service_for(request).get(db, project_id, asset_id)
            except AssetMissing as exc:
                raise _http_error(exc) from None
            if asset.type != "skill":
                raise HTTPException(422, detail="仅 Skill 资产可导出")
            config = asset.config
            return {
                "name": asset.name,
                "business_number": asset.business_number,
                "skill_md": _render_skill_md(asset.name, asset.description, config),
                "references": config.get("references") or {},
                "scripts": config.get("scripts") or {},
            }

    return router


def _render_skill_md(name: str, description: str | None, config: dict[str, Any]) -> str:
    """生成标准 SKILL.md（frontmatter + 正文）。"""
    raw_metadata: Any = config.get("metadata") or {}
    lines = ["---", f"name: {name}", f"description: {description or ''}"]
    if isinstance(raw_metadata, dict) and raw_metadata:
        metadata = cast(dict[str, Any], raw_metadata)
        lines.append("metadata:")
        for key, value in metadata.items():
            lines.append(f"  {key}: {value}")
    lines.append("---")
    lines.append("")
    lines.append(str(config.get("instructions") or ""))
    return "\n".join(lines) + "\n"
