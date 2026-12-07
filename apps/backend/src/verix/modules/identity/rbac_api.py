from collections.abc import Callable
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field, StringConstraints

from verix.core.errors import ErrorResponse, handle_http_error
from verix.core.http_auth import Token

from .authorization import Conflict, Forbidden, Missing, Unauthenticated
from .permissions import PROTECTED_PERMISSIONS, Permission
from .rbac import (
    Membership,
    PermissionDetails,
    PermissionRoleListing,
    Rbac,
    RoleDetails,
    RoleMember,
    RoleStats,
)


class RoleInput(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
    display_name: Annotated[str, StringConstraints(strip_whitespace=True, max_length=80)] | None = (
        None
    )
    description: Annotated[str, StringConstraints(strip_whitespace=True, max_length=255)] | None = (
        None
    )
    permissions: set[Permission] = Field(max_length=len(Permission))


class RoleCatalog(BaseModel):
    roles: list[RoleDetails]
    permissions: list[Permission]
    protected_permissions: list[Permission]
    stats: RoleStats
    total: int
    limit: int | None
    offset: int


class Assignment(BaseModel):
    roles: set[UUID] = Field(max_length=100)


class MemberStatus(BaseModel):
    enabled: bool


class RoleStatus(BaseModel):
    enabled: bool


RBAC_ERRORS: dict[type[Exception], int] = {
    Unauthenticated: 401,
    Forbidden: 403,
    Missing: 404,
    Conflict: 409,
}


async def handle_rbac_error(request: Request, exc: Exception) -> Response:
    status = RBAC_ERRORS[type(exc)]
    headers = {"Cache-Control": "no-store"}
    if status == 401:
        headers["WWW-Authenticate"] = "Bearer"
    return await handle_http_error(request, HTTPException(status, headers=headers))


def rbac_router(
    get_rbac: Callable[[Request], Rbac], catalog: Callable[[], tuple[Permission, ...]]
) -> APIRouter:
    router = APIRouter(
        prefix="/identity",
        tags=["authorization"],
        responses={status: {"model": ErrorResponse} for status in (401, 403, 404, 409)},
    )

    @router.get("/roles")
    async def list_roles(
        service: Annotated[Rbac, Depends(get_rbac)],
        token: Token,
        response: Response,
        q: Annotated[str, Query(max_length=100)] = "",
        enabled: bool | None = None,
        builtin: bool | None = None,
        limit: Annotated[int | None, Query(ge=1, le=100)] = None,
        offset: Annotated[int, Query(ge=0)] = 0,
    ) -> RoleCatalog:
        response.headers["Cache-Control"] = "no-store"
        listing = await service.list_roles(
            token,
            query=q.strip(),
            enabled=enabled,
            builtin=builtin,
            limit=limit,
            offset=offset,
        )
        return RoleCatalog(
            roles=listing.roles,
            permissions=list(catalog()),
            protected_permissions=sorted(PROTECTED_PERMISSIONS),
            stats=listing.stats,
            total=listing.total,
            limit=listing.limit,
            offset=listing.offset,
        )

    @router.post("/roles", status_code=201)
    async def create_role(
        data: RoleInput, service: Annotated[Rbac, Depends(get_rbac)], token: Token
    ) -> RoleDetails:
        return await service.save_role(
            token,
            None,
            data.name,
            data.display_name or None,
            data.description or None,
            data.permissions,
        )

    @router.get("/roles/{role_id}")
    async def role_details(
        role_id: UUID, service: Annotated[Rbac, Depends(get_rbac)], token: Token
    ) -> RoleDetails:
        return await service.role_details(token, role_id)

    @router.get("/roles/{role_id}/users")
    async def role_members(
        role_id: UUID, service: Annotated[Rbac, Depends(get_rbac)], token: Token
    ) -> list[RoleMember]:
        return await service.role_members(token, role_id)

    @router.put("/roles/{role_id}")
    async def update_role(
        role_id: UUID, data: RoleInput, service: Annotated[Rbac, Depends(get_rbac)], token: Token
    ) -> RoleDetails:
        return await service.save_role(
            token,
            role_id,
            data.name,
            data.display_name or None,
            data.description or None,
            data.permissions,
        )

    @router.put("/roles/{role_id}/status", status_code=204)
    async def set_role_status(
        role_id: UUID,
        data: RoleStatus,
        service: Annotated[Rbac, Depends(get_rbac)],
        token: Token,
    ) -> None:
        await service.set_role_status(token, role_id, data.enabled)

    @router.delete("/roles/{role_id}", status_code=204)
    async def delete_role(
        role_id: UUID, service: Annotated[Rbac, Depends(get_rbac)], token: Token
    ) -> None:
        await service.delete_role(token, role_id)

    @router.get("/permissions")
    async def list_permissions(
        service: Annotated[Rbac, Depends(get_rbac)], token: Token, response: Response
    ) -> list[PermissionDetails]:
        response.headers["Cache-Control"] = "no-store"
        return await service.list_permissions(token)

    @router.get("/permissions/{code}")
    async def permission_details(
        code: Permission, service: Annotated[Rbac, Depends(get_rbac)], token: Token
    ) -> PermissionRoleListing:
        return await service.permission_details(token, code)

    @router.get("/members")
    async def list_members(
        service: Annotated[Rbac, Depends(get_rbac)], token: Token, response: Response
    ) -> list[Membership]:
        response.headers["Cache-Control"] = "no-store"
        return await service.list_members(token)

    @router.put("/members/{user_id}/roles", status_code=204)
    async def assign(
        user_id: UUID, data: Assignment, service: Annotated[Rbac, Depends(get_rbac)], token: Token
    ) -> None:
        await service.set_member(token, user_id, roles=data.roles)

    @router.put("/members/{user_id}/status", status_code=204)
    async def set_status(
        user_id: UUID, data: MemberStatus, service: Annotated[Rbac, Depends(get_rbac)], token: Token
    ) -> None:
        await service.set_member(token, user_id, enabled=data.enabled)

    @router.delete("/members/{user_id}", status_code=204)
    async def remove_member(
        user_id: UUID, service: Annotated[Rbac, Depends(get_rbac)], token: Token
    ) -> None:
        await service.set_member(token, user_id, remove=True)

    return router
