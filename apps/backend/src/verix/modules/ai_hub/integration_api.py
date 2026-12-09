"""业务集成 HTTP 路由：Scene、绑定、执行、候选采用、反馈与溯源。"""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from verix.core.errors import ErrorResponse
from verix.core.http_auth import Token

SceneKey = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)]


class BindingCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    scene_key: SceneKey
    capability_id: UUID
    capability_version: int | None = None


class SceneExecute(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    scene_key: SceneKey
    input: dict[str, Any] = Field(default_factory=dict)
    business_ref: dict[str, Any] = Field(default_factory=dict)


class AdoptionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    indexes: list[int] | None = None


class RejectionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    reason: Reason | None = None


class FeedbackRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    scene_key: SceneKey
    run_id: UUID
    candidate_id: UUID | None = None
    verdict: str = Field(pattern="^(valid|invalid)$")
    adoption: str = Field(pattern="^(accepted|partial|rejected)$")
    reason: Reason | None = None
    edited_summary: Annotated[str, StringConstraints(max_length=2000)] | None = None


def integration_router(
    sessions_for: Callable[[Request], async_sessionmaker[AsyncSession]],
    require_scene: Callable[[Request, str, str], Awaitable[Any]],
    list_scenes: Callable[[], list[dict[str, Any]]],
    list_capabilities: Callable[[Request, str, UUID, str], Awaitable[list[dict[str, Any]]]],
    bind_capability: Callable[[Request, str, BindingCreate], Awaitable[dict[str, Any]]],
    current_binding: Callable[[Request, str, UUID, str], Awaitable[dict[str, Any] | None]],
    execute: Callable[[Request, str, SceneExecute], Awaitable[dict[str, Any]]],
    get_candidate: Callable[[Request, str, UUID, UUID], Awaitable[dict[str, Any]]],
    adopt: Callable[[Request, str, UUID, UUID, AdoptionRequest], Awaitable[dict[str, Any]]],
    reject: Callable[[Request, str, UUID, UUID, RejectionRequest], Awaitable[dict[str, Any]]],
    feedback: Callable[[Request, str, FeedbackRequest], Awaitable[dict[str, Any]]],
    trace_handler: Callable[[Request, str, UUID, str, str], Awaitable[list[dict[str, Any]]]],
) -> APIRouter:
    router = APIRouter(
        prefix="/ai/integration",
        tags=["ai-integration"],
        responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}},
    )

    @router.get("/scenes")
    async def scenes_catalog(request: Request, token: Token) -> list[dict[str, Any]]:
        await require_scene(request, token, "ai:scene:read")
        return list_scenes()

    @router.get("/scenes/{scene_key}/capabilities")
    async def compatible_capabilities(
        request: Request, token: Token, scene_key: str, project_id: UUID
    ) -> list[dict[str, Any]]:
        await require_scene(request, token, "ai:scene:read")
        return await list_capabilities(request, token, project_id, scene_key)

    @router.post("/bindings", status_code=201)
    async def create_binding(request: Request, token: Token, data: BindingCreate) -> dict[str, Any]:
        return await bind_capability(request, token, data)

    @router.get("/bindings/{scene_key}")
    async def get_binding(
        request: Request, token: Token, scene_key: str, project_id: UUID
    ) -> dict[str, Any]:
        await require_scene(request, token, "ai:scene:read")
        binding = await current_binding(request, token, project_id, scene_key)
        if binding is None:
            raise HTTPException(404)
        return binding

    @router.post("/scenes/{scene_key}/execute", status_code=202)
    async def execute_scene(
        request: Request, token: Token, scene_key: str, data: SceneExecute
    ) -> dict[str, Any]:
        if data.scene_key != scene_key:
            raise HTTPException(422)
        return await execute(request, token, data)

    @router.get("/candidates/{candidate_id}")
    async def candidate(
        request: Request, token: Token, candidate_id: UUID, project_id: UUID
    ) -> dict[str, Any]:
        return await get_candidate(request, token, project_id, candidate_id)

    @router.post("/candidates/{candidate_id}/adopt")
    async def adopt_candidate(
        request: Request, token: Token, candidate_id: UUID, data: AdoptionRequest
    ) -> dict[str, Any]:
        return await adopt(request, token, candidate_id, data.project_id, data)

    @router.post("/candidates/{candidate_id}/reject")
    async def reject_candidate(
        request: Request, token: Token, candidate_id: UUID, data: RejectionRequest
    ) -> dict[str, Any]:
        return await reject(request, token, candidate_id, data.project_id, data)

    @router.post("/feedback", status_code=201)
    async def submit_feedback(
        request: Request, token: Token, data: FeedbackRequest
    ) -> dict[str, Any]:
        return await feedback(request, token, data)

    @router.get("/trace")
    async def trace(
        request: Request,
        token: Token,
        project_id: UUID,
        object_type: Annotated[str, StringConstraints(max_length=64)],
        object_id: Annotated[str, StringConstraints(max_length=64)],
    ) -> list[dict[str, Any]]:
        return await trace_handler(request, token, project_id, object_type, object_id)

    @router.get("/adapters")
    async def adapters(request: Request, token: Token) -> dict[str, Any]:
        """业务适配器就绪度（区分生产实现与测试夹具）。"""
        await require_scene(request, token, "ai:scene:read")
        from .business_adapters import registered_scenes

        return {"savers": registered_scenes()}

    return router
