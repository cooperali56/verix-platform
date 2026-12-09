"""AI Builder HTTP 路由：工作空间、会话、构建请求、发布计划与运行事件。"""

from __future__ import annotations

from collections.abc import AsyncIterator, Awaitable, Callable
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.sse import EventSourceResponse
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from verix.core.errors import ErrorResponse
from verix.core.http_auth import Token

from .models import (
    AiAsset,
    AiBuilderMessage,
    AiBuilderPlan,
    AiBuilderRun,
    AiBuilderWorkspaceAsset,
)

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]
Message = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20000)]


class WorkspaceCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    name: Name
    description: Description | None = None


class WorkspaceUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Name | None = None
    description: Description | None = None
    archived: bool = False


class EvidenceAttach(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    experiment_id: UUID
    sample_id: UUID | None = None
    run_id: UUID | None = None
    result_status: str = Field(default="quality_failed", max_length=24)
    reason: str | None = Field(default=None, max_length=1000)


class BuildRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    message: Message = Field(...)


def _message_dict(row: AiBuilderMessage) -> dict[str, Any]:
    return {
        "id": str(row.id),
        "role": row.role,
        "content": row.content,
        "builder_run_id": str(row.builder_run_id) if row.builder_run_id else None,
        "metadata": row.metadata_ or {},
        "created_at": row.created_at.isoformat(),
    }


def builder_router(
    sessions_for: Callable[[Request], async_sessionmaker[AsyncSession]],
    require_workspace: Callable[[Request, str, UUID, UUID], Awaitable[dict[str, Any]]],
    create_workspace: Callable[[Request, str, WorkspaceCreate], Awaitable[dict[str, Any]]],
    list_workspaces: Callable[[Request, str, UUID], Awaitable[list[dict[str, Any]]]],
    update_workspace: Callable[
        [Request, str, UUID, UUID, WorkspaceUpdate], Awaitable[dict[str, Any]]
    ],
    submit_build: Callable[[Request, str, UUID, UUID, BuildRequest], Awaitable[dict[str, Any]]],
    cancel_builder_run: Callable[[Request, str, UUID, UUID], Awaitable[dict[str, Any]]],
    build_builder_event_stream: Callable[[Request, UUID, UUID, int], AsyncIterator[Any]],
    require_builder_run: Callable[[Request, str, UUID, UUID], Awaitable[dict[str, Any]]],
    attach_evidence: Callable[[Request, str, UUID, EvidenceAttach], Awaitable[dict[str, Any]]],
) -> APIRouter:
    router = APIRouter(
        prefix="/ai/builder",
        tags=["ai-builder"],
        responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}},
    )

    @router.post("/workspaces", status_code=201)
    async def create(request: Request, token: Token, data: WorkspaceCreate) -> dict[str, Any]:
        return await create_workspace(request, token, data)

    @router.get("/workspaces")
    async def list_all(request: Request, token: Token, project_id: UUID) -> list[dict[str, Any]]:
        return await list_workspaces(request, token, project_id)

    @router.get("/workspaces/{workspace_id}")
    async def detail(
        request: Request, token: Token, project_id: UUID, workspace_id: UUID
    ) -> dict[str, Any]:
        workspace = await require_workspace(request, token, project_id, workspace_id)
        async with sessions_for(request)() as db:
            asset_rows = await db.execute(
                select(AiBuilderWorkspaceAsset.asset_id, AiBuilderWorkspaceAsset.role).where(
                    AiBuilderWorkspaceAsset.workspace_id == workspace_id
                )
            )
            message_rows = await db.scalars(
                select(AiBuilderMessage)
                .where(AiBuilderMessage.workspace_id == workspace_id)
                .order_by(AiBuilderMessage.created_at, AiBuilderMessage.id)
                .limit(200)
            )
            plan_rows = await db.scalars(
                select(AiBuilderPlan)
                .where(AiBuilderPlan.workspace_id == workspace_id)
                .order_by(AiBuilderPlan.created_at.desc())
                .limit(10)
            )
        return {
            "workspace": workspace,
            "assets": [{"asset_id": str(a), "role": role} for a, role in asset_rows],
            "messages": [_message_dict(m) for m in message_rows],
            "plans": [
                {
                    "plan_id": str(p.id),
                    "business_number": p.business_number,
                    "capability_id": str(p.capability_id),
                    "status": p.status,
                    "fingerprint": p.fingerprint,
                    "created_at": p.created_at.isoformat(),
                }
                for p in plan_rows
            ],
        }

    @router.patch("/workspaces/{workspace_id}")
    async def patch(
        request: Request, token: Token, project_id: UUID, workspace_id: UUID, data: WorkspaceUpdate
    ) -> dict[str, Any]:
        return await update_workspace(request, token, project_id, workspace_id, data)

    @router.get("/workspaces/{workspace_id}/messages")
    async def messages(
        request: Request, token: Token, project_id: UUID, workspace_id: UUID
    ) -> list[dict[str, Any]]:
        await require_workspace(request, token, project_id, workspace_id)
        async with sessions_for(request)() as db:
            rows = await db.scalars(
                select(AiBuilderMessage)
                .where(AiBuilderMessage.workspace_id == workspace_id)
                .order_by(AiBuilderMessage.created_at, AiBuilderMessage.id)
                .limit(500)
            )
            return [_message_dict(m) for m in rows]

    @router.post("/workspaces/{workspace_id}/messages", status_code=202)
    async def submit(
        request: Request, token: Token, project_id: UUID, workspace_id: UUID, data: BuildRequest
    ) -> dict[str, Any]:
        return await submit_build(request, token, project_id, workspace_id, data)

    @router.get("/workspaces/{workspace_id}/assets")
    async def workspace_assets(
        request: Request, token: Token, project_id: UUID, workspace_id: UUID
    ) -> list[dict[str, Any]]:
        await require_workspace(request, token, project_id, workspace_id)
        async with sessions_for(request)() as db:
            rows = await db.execute(
                select(AiAsset.id, AiAsset.type, AiAsset.name, AiAsset.status)
                .join(AiBuilderWorkspaceAsset, AiBuilderWorkspaceAsset.asset_id == AiAsset.id)
                .where(AiBuilderWorkspaceAsset.workspace_id == workspace_id)
                .order_by(AiBuilderWorkspaceAsset.added_at)
            )
            return [{"asset_id": str(i), "type": t, "name": n, "status": s} for i, t, n, s in rows]

    @router.get("/workspaces/{workspace_id}/plans")
    async def plans(
        request: Request, token: Token, project_id: UUID, workspace_id: UUID
    ) -> list[dict[str, Any]]:
        await require_workspace(request, token, project_id, workspace_id)
        async with sessions_for(request)() as db:
            rows = await db.scalars(
                select(AiBuilderPlan)
                .where(AiBuilderPlan.workspace_id == workspace_id)
                .order_by(AiBuilderPlan.created_at.desc())
                .limit(20)
            )
            return [
                {
                    "plan_id": str(p.id),
                    "business_number": p.business_number,
                    "capability_id": str(p.capability_id),
                    "status": p.status,
                    "fingerprint": p.fingerprint,
                    "plan": p.plan,
                    "created_at": p.created_at.isoformat(),
                }
                for p in rows
            ]

    @router.post("/workspaces/{workspace_id}/evidence", status_code=201)
    async def evidence(
        request: Request, token: Token, workspace_id: UUID, data: EvidenceAttach
    ) -> dict[str, Any]:
        """将真实评测失败证据带入工作空间，供 Builder 分析并修改草稿。"""
        return await attach_evidence(request, token, workspace_id, data)

    @router.get("/runs/{run_id}")
    async def run_detail(
        request: Request, token: Token, project_id: UUID, run_id: UUID
    ) -> dict[str, Any]:
        async with sessions_for(request)() as db:
            row = await db.get(AiBuilderRun, run_id)
            if row is None or row.project_id != project_id:
                raise HTTPException(404)
        return _run_dict(row)

    @router.post("/runs/{run_id}/cancel")
    async def cancel(
        request: Request, token: Token, project_id: UUID, run_id: UUID
    ) -> dict[str, Any]:
        return await cancel_builder_run(request, token, project_id, run_id)

    async def authorize_events(
        request: Request, token: Token, run_id: UUID, project_id: UUID
    ) -> None:
        await require_builder_run(request, token, project_id, run_id)

    @router.get(
        "/runs/{run_id}/events",
        response_class=EventSourceResponse,
        dependencies=[Depends(authorize_events)],
    )
    async def events(
        request: Request,
        project_id: UUID,
        run_id: UUID,
        after: int = 0,
    ) -> AsyncIterator[Any]:
        async for event in build_builder_event_stream(request, project_id, run_id, after):
            yield event

    return router


def _run_dict(row: AiBuilderRun) -> dict[str, Any]:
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
