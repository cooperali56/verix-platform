from collections.abc import Awaitable, Callable
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, StrictStr, ValidationError

from verix.core.errors import ErrorResponse

from .configuration import ConfigurationService, ConfirmationRequired, StaleVersion
from .registry import ConfigKey, Configuration, PublicDefaults

bearer = HTTPBearer(auto_error=False)


def token_from(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> str:
    if credentials is None:
        raise HTTPException(401, headers={"WWW-Authenticate": "Bearer"})
    return credentials.credentials


class ConfigUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: StrictInt = Field(ge=1)
    changes: dict[ConfigKey, StrictStr | StrictInt | None] = Field(min_length=1)
    confirm_security: StrictBool = False


class SystemVersion(BaseModel):
    platform_version: str
    api_version: str


def configuration_router(
    service: Callable[[Request], ConfigurationService],
    read_authorized: Callable[[Request, str], Awaitable[None]],
    write: Callable[[Request, str, ConfigUpdate], Awaitable[Configuration]],
    status_authorized: Callable[[Request, str], Awaitable[None]],
    platform_version: str,
    api_version: str,
) -> APIRouter:
    router = APIRouter(
        prefix="/system",
        tags=["configuration"],
        responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}},
    )

    @router.get("/defaults")
    async def defaults(request: Request, response: Response) -> PublicDefaults:
        response.headers["Cache-Control"] = "no-store"
        return await service(request).public_defaults()

    @router.get("/version")
    async def version(
        request: Request,
        response: Response,
        token: Annotated[str, Depends(token_from)],
    ) -> SystemVersion:
        await status_authorized(request, token)
        response.headers["Cache-Control"] = "no-store"
        return SystemVersion(platform_version=platform_version, api_version=api_version)

    @router.get("/configuration")
    async def read(
        request: Request,
        response: Response,
        token: Annotated[str, Depends(token_from)],
    ) -> Configuration:
        await read_authorized(request, token)
        response.headers["Cache-Control"] = "no-store"
        return await service(request).read()

    @router.put("/configuration", responses={409: {"model": ErrorResponse}})
    async def update(
        data: ConfigUpdate,
        request: Request,
        response: Response,
        token: Annotated[str, Depends(token_from)],
    ) -> Configuration:
        headers = {"Cache-Control": "no-store"}
        try:
            result = await write(request, token, data)
        except StaleVersion as exc:
            raise HTTPException(409, headers=headers) from exc
        except (ConfirmationRequired, ValidationError) as exc:
            raise HTTPException(422, headers=headers) from exc
        response.headers.update(headers)
        return result

    return router
