"""Seed browser fixture accounts in the disposable CI database."""

import asyncio
import os
from datetime import UTC, datetime

from sqlalchemy import select

from verix.core.config import Settings
from verix.infrastructure.resources import open_resources
from verix.modules.identity.credentials import PASSWORDS
from verix.modules.identity.models import Role, RolePermission, User, UserRole
from verix.modules.identity.permissions import SUPER_ADMIN, Permission


async def main() -> None:
    browser_hash = PASSWORDS.hash(os.environ["VERIX_E2E_PASSWORD"])
    async with (
        open_resources(Settings.model_validate({})) as resources,
        resources.sessions.begin() as db,
    ):
        super_admin_id = (
            await db.scalars(select(Role.id).where(Role.name == SUPER_ADMIN, Role.builtin))
        ).one()
        asset_reader = Role(name="frontend-assets-fixture", builtin=False)
        db.add(asset_reader)
        await db.flush()
        db.add(
            RolePermission(role_id=asset_reader.id, permission_code=Permission.FRONTEND_ASSET_READ)
        )
        for browser in ("chromium", "firefox", "webkit"):
            for actor, role_id in (
                ("admin", super_admin_id),
                ("reader", asset_reader.id),
                ("member", None),
            ):
                user = User(
                    username=f"assets-{actor}-{browser}",
                    password_hash=browser_hash,
                    enabled=True,
                    is_admin=False,
                    created_at=datetime.now(UTC),
                )
                db.add(user)
                await db.flush()
                if role_id is not None:
                    db.add(UserRole(user_id=user.id, role_id=role_id))

    print("Frontend Assets: nine browser accounts seeded into the isolated integration database.")


asyncio.run(main())
