from collections.abc import Awaitable, Callable
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field, SecretStr, StringConstraints, field_validator

from verix.core.errors import ErrorResponse
from verix.core.http_auth import Token
from verix.shared.pagination import Page, PageQuery

from .accounts import (
    Accounts,
    InvalidCredential,
    LoginDetails,
    Profile,
    SessionDetails,
    UserDetails,
)
from .credentials import normalize_username
from .rate_limit import LoginLimited, LoginUnavailable


def no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


DisplayName = Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]
HexDigest = Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{64}$")]
NewPassword = Annotated[SecretStr, Field(min_length=15, max_length=1024)]


class Username(BaseModel):
    username: str = Field(max_length=128)

    @field_validator("username")
    @classmethod
    def validate_username(cls, value: str) -> str:
        return normalize_username(value)


class ProfileInput(BaseModel):
    display_name: DisplayName | None = None


class UserInput(Username, ProfileInput):
    pass


class ResetDigest(BaseModel):
    digest: HexDigest = Field(repr=False)


class CreateUser(UserInput, ResetDigest):
    pass


class Redeem(Username):
    code: SecretStr
    new_password: NewPassword

    @field_validator("code")
    @classmethod
    def validate_code(cls, value: SecretStr) -> SecretStr:
        if len(value.get_secret_value()) != 64 or any(
            char not in "0123456789abcdef" for char in value.get_secret_value()
        ):
            raise ValueError("Invalid credential format")
        return value


class ChangePassword(BaseModel):
    current_password: SecretStr = Field(min_length=1, max_length=1024)
    new_password: NewPassword


async def check_credential(operation: Awaitable[None]) -> None:
    try:
        await operation
    except InvalidCredential as exc:
        raise HTTPException(400, headers={"Cache-Control": "no-store"}) from exc
    except LoginLimited as exc:
        raise HTTPException(
            429, headers={"Retry-After": str(exc.retry_after), "Cache-Control": "no-store"}
        ) from exc
    except LoginUnavailable as exc:
        raise HTTPException(503, headers={"Cache-Control": "no-store"}) from exc


def accounts_router(get: Callable[[Request], Accounts], origin: str) -> APIRouter:
    router = APIRouter(
        prefix="/identity",
        tags=["accounts"],
        dependencies=[Depends(no_store)],
        responses={
            status: {"model": ErrorResponse} for status in (400, 401, 403, 404, 409, 429, 503)
        },
    )

    @router.get("/users")
    async def list_users(
        service: Annotated[Accounts, Depends(get)],
        token: Token,
        page: Annotated[PageQuery, Depends()],
        q: Annotated[str, Query(max_length=100)] = "",
        enabled: bool | None = None,
        role_id: UUID | None = None,
    ) -> Page[UserDetails]:
        return await service.list_users(token, page, q.strip(), enabled, role_id)

    @router.post("/users", status_code=201)
    async def create_user(
        service: Annotated[Accounts, Depends(get)], token: Token, data: CreateUser
    ) -> UserDetails:
        return await service.save_user(
            token, None, data.username, data.display_name or None, data.digest
        )

    @router.get("/users/{user_id}")
    async def user_details(
        service: Annotated[Accounts, Depends(get)], token: Token, user_id: UUID
    ) -> UserDetails:
        return await service.user_details(token, user_id)

    @router.put("/users/{user_id}")
    async def update_user(
        service: Annotated[Accounts, Depends(get)], token: Token, user_id: UUID, data: UserInput
    ) -> UserDetails:
        return await service.save_user(token, user_id, data.username, data.display_name or None)

    @router.put("/users/{user_id}/password-reset", status_code=204)
    async def reset(
        service: Annotated[Accounts, Depends(get)], token: Token, user_id: UUID, data: ResetDigest
    ) -> None:
        await service.reset(token, user_id, data.digest)

    @router.get("/users/{user_id}/logins")
    async def user_logins(
        service: Annotated[Accounts, Depends(get)], token: Token, user_id: UUID
    ) -> list[LoginDetails]:
        await service.user_details(token, user_id)
        return await service.login_records(token, user_id)

    @router.post("/recover", status_code=204)
    async def redeem(
        request: Request, service: Annotated[Accounts, Depends(get)], data: Redeem
    ) -> None:
        if request.headers.getlist("origin") != [origin] or request.headers.getlist(
            "x-verix-csrf"
        ) != ["1"]:
            raise HTTPException(403, headers={"Cache-Control": "no-store"})
        await check_credential(
            service.redeem(
                data.username, data.code.get_secret_value(), data.new_password.get_secret_value()
            )
        )

    @router.get("/profile")
    async def profile(service: Annotated[Accounts, Depends(get)], token: Token) -> Profile:
        return await service.profile(token)

    @router.put("/profile")
    async def update_profile(
        service: Annotated[Accounts, Depends(get)], token: Token, data: ProfileInput
    ) -> Profile:
        return await service.profile(token, data.display_name or None, write=True)

    @router.put("/profile/password", status_code=204)
    async def password(
        service: Annotated[Accounts, Depends(get)], token: Token, data: ChangePassword
    ) -> None:
        await check_credential(
            service.change_password(
                token,
                data.current_password.get_secret_value(),
                data.new_password.get_secret_value(),
            )
        )

    @router.get("/profile/sessions")
    async def sessions(
        service: Annotated[Accounts, Depends(get)], token: Token
    ) -> list[SessionDetails]:
        return await service.sessions(token)

    @router.delete("/profile/sessions", status_code=204)
    async def revoke_others(service: Annotated[Accounts, Depends(get)], token: Token) -> None:
        await service.revoke(token, None)

    @router.delete("/profile/sessions/{session_id}", status_code=204)
    async def revoke(
        service: Annotated[Accounts, Depends(get)], token: Token, session_id: UUID
    ) -> None:
        await service.revoke(token, session_id)

    @router.get("/profile/logins")
    async def logins(
        service: Annotated[Accounts, Depends(get)], token: Token
    ) -> list[LoginDetails]:
        return await service.login_records(token)

    return router
