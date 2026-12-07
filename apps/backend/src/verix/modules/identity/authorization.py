from dataclasses import dataclass
from typing import NamedTuple
from uuid import UUID

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from .models import Role, RolePermission, UserRole
from .permissions import SUPER_ADMIN, Permission


@dataclass(frozen=True, slots=True)
class Access:
    permissions: frozenset[Permission]
    super_admin: bool

    def allows(self, permission: Permission) -> bool:
        return permission in self.permissions


class ResourceScope(NamedTuple):
    """Resolved by the resource's owning service before it authorizes a scoped operation."""

    project_id: UUID
    owner_id: UUID


async def access_for(db: AsyncSession, user_id: UUID) -> Access:
    grants = await db.execute(
        select(Role.name, Role.builtin, RolePermission.permission_code)
        .join(UserRole, UserRole.role_id == Role.id)
        .outerjoin(RolePermission, RolePermission.role_id == Role.id)
        .where(UserRole.user_id == user_id, Role.enabled.is_(True))
    )
    rows = grants.all()
    codes = {code for _, _, code in rows}
    return Access(
        frozenset(permission for permission in Permission if permission.value in codes),
        any(name == SUPER_ADMIN and builtin for name, builtin, _ in rows),
    )


async def lock_rbac(db: AsyncSession) -> None:
    # Serialize grants, revocations and administrator availability checks across workers.
    await db.execute(text("SELECT pg_advisory_xact_lock(621532816)"))


class Forbidden(Exception):
    pass


class Missing(Exception):
    pass


class Conflict(Exception):
    pass


class Unauthenticated(Exception):
    pass
