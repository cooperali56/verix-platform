from collections.abc import Awaitable, Callable
from contextlib import AbstractAsyncContextManager
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, StringConstraints
from sqlalchemy.ext.asyncio import AsyncSession

from verix.core.errors import ErrorResponse
from verix.core.http_auth import Token

from .public import Project, ProjectAccess, ProjectMissing, Projects


class ProjectCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    description: (
        Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None
    ) = None


def project_router(
    service_for: Callable[[Request], Projects],
    access_for: Callable[[Request, str], Awaitable[ProjectAccess]],
    mutation: Callable[[Request, str], AbstractAsyncContextManager[tuple[AsyncSession, UUID]]],
) -> APIRouter:
    router = APIRouter(
        prefix="/projects",
        tags=["projects"],
        responses={status: {"model": ErrorResponse} for status in (401, 403)},
    )

    @router.get("")
    async def list_projects(request: Request, token: Token, response: Response) -> list[Project]:
        access = await access_for(request, token)
        response.headers["Cache-Control"] = "no-store"
        return await service_for(request).list(access)

    @router.post("", status_code=201)
    async def create_project(
        request: Request, token: Token, data: ProjectCreate, response: Response
    ) -> Project:
        async with mutation(request, token) as (db, actor_id):
            project = await service_for(request).create(
                db, actor_id, data.name, data.description or None
            )
        response.headers["Cache-Control"] = "no-store"
        return project

    @router.get("/{project_id}", responses={404: {"model": ErrorResponse}})
    async def get_project(
        request: Request, token: Token, project_id: UUID, response: Response
    ) -> Project:
        access = await access_for(request, token)
        response.headers["Cache-Control"] = "no-store"
        try:
            return await service_for(request).get(access, project_id)
        except ProjectMissing:
            raise HTTPException(404) from None

    return router
