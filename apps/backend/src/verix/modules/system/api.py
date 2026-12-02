from asyncio import sleep
from collections.abc import AsyncIterable, Awaitable, Callable
from datetime import UTC, datetime
from typing import Annotated, Literal

import structlog
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi.sse import EventSourceResponse

from verix.core.errors import ErrorResponse
from verix.modules.system.application import Heartbeat, Readiness

log = structlog.stdlib.get_logger(__name__)


def health_router(readiness: Callable[[Request], Awaitable[Readiness]]) -> APIRouter:
    router = APIRouter(prefix="/health", tags=["system"])

    @router.get("/live")
    async def live() -> dict[str, Literal["alive"]]:
        return {"status": "alive"}

    @router.get("/ready", responses={503: {"model": Readiness}})
    async def ready(request: Request, response: Response) -> Readiness:
        result = await readiness(request)
        if result.status == "unavailable":
            response.status_code = 503
        return result

    return router


def system_router(
    readiness: Callable[[Request], Awaitable[Readiness]],
    require: Callable[[Request, str], Awaitable[None]],
    allowed: Callable[[Request, str], Awaitable[bool]],
) -> APIRouter:
    router = APIRouter(
        prefix="/system",
        tags=["system"],
        responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}},
    )
    bearer = HTTPBearer(auto_error=False)

    async def authorize(
        request: Request,
        credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    ) -> str:
        if credentials is None:
            raise HTTPException(401, headers={"WWW-Authenticate": "Bearer"})
        await require(request, credentials.credentials)
        return credentials.credentials

    @router.get("/health", dependencies=[Depends(authorize)])
    async def health(request: Request, response: Response) -> Readiness:
        response.headers["Cache-Control"] = "no-store"
        return await readiness(request)

    @router.get("/events", response_class=EventSourceResponse)
    async def events(
        request: Request, token: Annotated[str, Depends(authorize)]
    ) -> AsyncIterable[Heartbeat]:
        log.info("system_stream_opened")
        try:
            while await allowed(request, token):
                yield Heartbeat(sent_at=datetime.now(UTC))
                await sleep(10)
        finally:
            log.info("system_stream_closed")

    return router
