from collections.abc import Callable
from datetime import UTC, datetime
from typing import Annotated, Self
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, SecretStr, field_validator

from verix.core.errors import ErrorResponse, handle_http_error
from verix.core.http_auth import Token

from .application import Identity, Principal, SessionGrant
from .credentials import normalize_username
from .permissions import Permission
from .rate_limit import LoginLimited, LoginUnavailable
from .tokens import ACCESS_LIFETIME

IDENTITY_PREFIX = "/identity"


class LoginRequest(BaseModel):
    username: str = Field(max_length=128)
    password: SecretStr = Field(min_length=1, max_length=1024)

    @field_validator("username")
    @classmethod
    def canonical_username(cls, value: str) -> str:
        return normalize_username(value)


class CurrentUser(BaseModel):
    id: UUID
    username: str
    is_admin: bool
    permissions: list[Permission]

    @classmethod
    def from_principal(cls, user: Principal) -> Self:
        return cls(
            id=user.id,
            username=user.username,
            is_admin=user.access.super_admin,
            permissions=sorted(user.access.permissions),
        )


class AccessResponse(BaseModel):
    access_token: str
    expires_in: int
    user: CurrentUser


def identity_router(get_identity: Callable[[Request], Identity], origin: str) -> APIRouter:
    secure = origin.startswith("https://")
    cookie = "__Host-verix_refresh" if secure else "verix_refresh"
    router = APIRouter(
        prefix=IDENTITY_PREFIX,
        tags=["identity"],
        responses={401: {"model": ErrorResponse}},
    )

    def protect_cookie(request: Request) -> None:
        if request.headers.getlist("origin") != [origin] or request.headers.getlist(
            "x-verix-csrf"
        ) != ["1"]:
            raise HTTPException(status_code=403, headers={"Cache-Control": "no-store"})

    def set_grant(response: Response, grant: SessionGrant) -> AccessResponse:
        response.headers["Cache-Control"] = "no-store"
        response.set_cookie(
            cookie,
            grant.refresh_token,
            path="/",
            secure=secure,
            httponly=True,
            samesite="strict",
            max_age=max(0, int((grant.expires_at - datetime.now(UTC)).total_seconds())),
        )
        expires_in = min(
            ACCESS_LIFETIME.total_seconds(), (grant.expires_at - datetime.now(UTC)).total_seconds()
        )
        return AccessResponse(
            access_token=grant.access_token,
            expires_in=max(0, int(expires_in)),
            user=CurrentUser.from_principal(grant.user),
        )

    def clear_cookie(response: Response) -> None:
        response.headers["Cache-Control"] = "no-store"
        response.delete_cookie(cookie, path="/", secure=secure, httponly=True, samesite="strict")

    async def require_user(request: Request, token: Token) -> Principal:
        user = await get_identity(request).current_user(token)
        if user is None:
            raise HTTPException(
                status_code=401,
                headers={
                    "WWW-Authenticate": "Bearer",
                    "Cache-Control": "no-store",
                },
            )
        return user

    csrf = [Depends(protect_cookie)]

    @router.post(
        "/login",
        dependencies=csrf,
        responses={
            403: {"model": ErrorResponse},
            429: {"model": ErrorResponse},
            503: {"model": ErrorResponse},
        },
    )
    async def login(data: LoginRequest, request: Request, response: Response) -> AccessResponse:
        try:
            grant = await get_identity(request).login(
                data.username,
                data.password.get_secret_value(),
                request.cookies.get(cookie, ""),
            )
        except LoginLimited as exc:
            raise HTTPException(
                status_code=429,
                headers={
                    "Retry-After": str(exc.retry_after),
                    "Cache-Control": "no-store",
                },
            ) from exc
        except LoginUnavailable as exc:
            raise HTTPException(status_code=503, headers={"Cache-Control": "no-store"}) from exc
        if grant is None:
            raise HTTPException(status_code=401, headers={"Cache-Control": "no-store"})
        return set_grant(response, grant)

    @router.post(
        "/refresh",
        response_model=AccessResponse,
        dependencies=csrf,
        responses={403: {"model": ErrorResponse}},
    )
    async def refresh(request: Request, response: Response) -> AccessResponse | Response:
        grant = await get_identity(request).refresh(request.cookies.get(cookie, ""))
        if grant is None:
            failure = await handle_http_error(request, HTTPException(status_code=401))
            clear_cookie(failure)
            return failure
        return set_grant(response, grant)

    @router.post(
        "/logout", status_code=204, dependencies=csrf, responses={403: {"model": ErrorResponse}}
    )
    async def logout(request: Request, response: Response) -> None:
        await get_identity(request).logout(request.cookies.get(cookie, ""))
        clear_cookie(response)

    @router.get("/me")
    async def me(
        response: Response, user: Annotated[Principal, Depends(require_user)]
    ) -> CurrentUser:
        response.headers["Cache-Control"] = "no-store"
        return CurrentUser.from_principal(user)

    return router
