"""Verify RBAC against the disposable PostgreSQL database and authenticated ASGI routes."""

import asyncio
import os
from datetime import UTC, datetime
from secrets import token_urlsafe
from uuid import uuid4

from httpx import ASGITransport, AsyncClient, Response
from sqlalchemy import select

from verix.core.config import Settings
from verix.infrastructure.resources import open_resources
from verix.main import create_app
from verix.modules.identity.credentials import PASSWORDS
from verix.modules.identity.models import Role, User, UserRole
from verix.modules.identity.permissions import (
    ROLE_ADMIN,
    SUPER_ADMIN,
    SYSTEM_VIEWER,
    Permission,
)

PREFIX = "/api/v1/identity"


def status(result: Response, expected: int) -> Response:
    if result.status_code != expected:
        raise AssertionError(f"Expected {expected}; received {result.status_code}")
    return result


async def main() -> None:
    config = Settings.model_validate({})
    app = create_app(config)
    password = token_urlsafe(24)
    password_hash = PASSWORDS.hash(password)
    browser_hash = PASSWORDS.hash(os.environ["VERIX_E2E_PASSWORD"])
    actors = {name: uuid4() for name in ("owner", "manager", "member", "other")}
    async with open_resources(config) as resources, resources.sessions.begin() as db:
        builtins = dict((await db.execute(select(Role.name, Role.id))).all())
        for name, user_id in actors.items():
            db.add(
                User(
                    id=user_id,
                    username=f"rbac-{name}",
                    password_hash=password_hash,
                    enabled=True,
                    is_admin=False,
                    created_at=datetime.now(UTC),
                )
            )
        for browser in ("chromium", "firefox", "webkit", "probe"):
            user_id = uuid4()
            db.add(
                User(
                    id=user_id,
                    username=f"rbac-{browser}",
                    password_hash=browser_hash,
                    enabled=True,
                    is_admin=False,
                    created_at=datetime.now(UTC),
                )
            )
            await db.flush()
            db.add(UserRole(user_id=user_id, role_id=builtins[SUPER_ADMIN]))
            db.add(
                User(
                    id=uuid4(),
                    username=f"rbac-assignee-{browser}",
                    password_hash=browser_hash,
                    enabled=True,
                    is_admin=False,
                    created_at=datetime.now(UTC),
                )
            )
        await db.flush()
        db.add(UserRole(user_id=actors["owner"], role_id=builtins[SUPER_ADMIN]))
        db.add(UserRole(user_id=actors["manager"], role_id=builtins[ROLE_ADMIN]))
        # Exercise the last-admin invariant independently of the browser fixture principals.
        other_supers = list(
            await db.scalars(
                select(User)
                .join(UserRole)
                .where(
                    UserRole.role_id == builtins[SUPER_ADMIN],
                    User.id != actors["owner"],
                )
            )
        )
        for user in other_supers:
            user.enabled = False

    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url=config.auth_origin) as client,
    ):

        async def login(username: str) -> dict[str, str]:
            result = status(
                await client.post(
                    f"{PREFIX}/login",
                    headers={"Origin": config.auth_origin, "X-Verix-CSRF": "1"},
                    json={"username": f"rbac-{username}", "password": password},
                    cookies=None,
                ),
                200,
            )
            client.cookies.clear()
            return {"Authorization": "Bearer " + result.json()["access_token"]}

        owner, manager, member = (
            await login("owner"),
            await login("manager"),
            await login("member"),
        )
        roles = f"{PREFIX}/roles"
        members = f"{PREFIX}/members"
        owner_path = f"{members}/{actors['owner']}"
        member_path = f"{members}/{actors['member']}"
        system = "/api/v1/system/health"
        events = "/api/v1/system/events"

        status(await client.get(roles), 401)
        status(await client.get(roles, headers=member), 403)
        status(await client.get(system, headers=member), 403)
        status(await client.get(events, headers=member), 403)
        status(await client.get(members, headers=manager), 403)
        status(
            await client.put(
                f"{member_path}/roles",
                headers=member,
                json={"roles": [str(builtins[SUPER_ADMIN])]},
            ),
            403,
        )
        status(
            await client.put(f"{owner_path}/roles", headers=manager, json={"roles": []}),
            403,
        )
        status(
            await client.put(f"{owner_path}/status", headers=manager, json={"enabled": False}),
            403,
        )
        status(await client.delete(owner_path, headers=manager), 403)
        status(await client.delete(f"{roles}/{builtins[SUPER_ADMIN]}", headers=owner), 403)
        status(
            await client.put(
                f"{roles}/{builtins[ROLE_ADMIN]}",
                headers=manager,
                json={"name": "changed", "permissions": []},
            ),
            403,
        )
        status(
            await client.post(
                roles,
                headers=manager,
                json={"name": "Escalate", "permissions": ["user:assign"]},
            ),
            403,
        )
        status(
            await client.post(
                roles,
                headers=owner,
                json={"name": "Protected", "permissions": ["user:status"]},
            ),
            403,
        )
        status(
            await client.post(
                roles,
                headers=owner,
                json={"name": "Unknown", "permissions": ["project:future"]},
            ),
            422,
        )
        status(
            await client.put(f"{owner_path}/roles", headers=owner, json={"roles": []}),
            409,
        )
        status(
            await client.put(f"{owner_path}/status", headers=owner, json={"enabled": False}),
            409,
        )
        status(await client.delete(owner_path, headers=owner), 409)

        readers = status(
            await client.post(
                roles,
                headers=manager,
                json={"name": "Reviewers", "permissions": ["role:read"]},
            ),
            201,
        ).json()
        operators = status(
            await client.post(
                roles,
                headers=owner,
                json={"name": "Operators", "permissions": ["system:read"]},
            ),
            201,
        ).json()
        status(
            await client.post(roles, headers=owner, json={"name": "operators", "permissions": []}),
            409,
        )
        status(await client.get(f"{PREFIX}/permissions", headers=member), 403)
        permissions_catalog = status(
            await client.get(f"{PREFIX}/permissions", headers=manager), 200
        ).json()
        assert {row["code"] for row in permissions_catalog} >= {"permission:read", "role:read"}
        permission_detail = status(
            await client.get(f"{PREFIX}/permissions/permission:read", headers=manager), 200
        ).json()
        assert permission_detail["permission"]["code"] == "permission:read"
        filtered_roles = status(
            await client.get(f"{roles}?q=Reviewers&limit=1", headers=manager), 200
        ).json()
        assert filtered_roles["total"] == 1
        assert filtered_roles["stats"]["total"] >= filtered_roles["total"]

        status(
            await client.put(
                f"{roles}/{builtins[SUPER_ADMIN]}/status",
                headers=owner,
                json={"enabled": False},
            ),
            403,
        )

        status_role = status(
            await client.post(
                roles,
                headers=owner,
                json={
                    "name": "status-probe",
                    "display_name": "状态探针",
                    "description": "RBAC status and permission probe",
                    "permissions": ["system:read"],
                },
            ),
            201,
        ).json()
        assert status_role["display_name"] == "状态探针"
        assert status_role["enabled"] is True
        status(
            await client.put(
                f"{member_path}/roles", headers=owner, json={"roles": [status_role["id"]]}
            ),
            204,
        )
        status(await client.get(system, headers=member), 200)
        status(
            await client.put(
                f"{roles}/{status_role['id']}/status", headers=owner, json={"enabled": False}
            ),
            204,
        )
        status(await client.get(system, headers=member), 403)
        status(
            await client.put(
                f"{members}/{actors['other']}/roles",
                headers=owner,
                json={"roles": [status_role["id"]]},
            ),
            409,
        )
        status(
            await client.put(
                f"{roles}/{status_role['id']}/status", headers=owner, json={"enabled": True}
            ),
            204,
        )
        status(await client.get(system, headers=member), 200)
        role_users = status(
            await client.get(f"{roles}/{status_role['id']}/users", headers=owner), 200
        ).json()
        assert [row["username"] for row in role_users] == ["rbac-member"]
        status(await client.get(f"{roles}/{status_role['id']}/users", headers=manager), 403)
        status(
            await client.put(
                f"{member_path}/roles",
                headers=owner,
                json={"roles": [readers["id"], operators["id"]]},
            ),
            204,
        )
        status(await client.get(roles, headers=member), 200)
        status(await client.get(system, headers=member), 200)
        me = status(await client.get(f"{PREFIX}/me", headers=member), 200).json()
        assert me["permissions"] == [Permission.ROLE_READ, Permission.SYSTEM_READ]
        status(
            await client.post(
                roles, headers=member, json={"name": "Unapproved", "permissions": []}
            ),
            403,
        )
        status(await client.delete(f"{roles}/{operators['id']}", headers=owner), 409)

        status(
            await client.put(
                f"{roles}/{readers['id']}",
                headers=manager,
                json={"name": "Reviewers", "permissions": []},
            ),
            200,
        )
        status(await client.get(roles, headers=member), 403)
        status(await client.get(system, headers=member), 200)
        status(
            await client.put(f"{member_path}/roles", headers=owner, json={"roles": []}),
            204,
        )
        status(await client.get(system, headers=member), 403)
        status(await client.delete(f"{roles}/{operators['id']}", headers=owner), 204)
        status(
            await client.put(f"{member_path}/status", headers=owner, json={"enabled": False}),
            204,
        )
        status(
            await client.put(f"{member_path}/status", headers=owner, json={"enabled": True}),
            204,
        )
        status(await client.get(f"{PREFIX}/me", headers=member), 401)

        other_path = f"{members}/{actors['other']}"
        status(
            await client.put(
                f"{other_path}/roles",
                headers=owner,
                json={"roles": [str(builtins[SUPER_ADMIN])]},
            ),
            204,
        )
        other = await login("other")
        # Each super administrator tries to disable itself concurrently.
        concurrent = await asyncio.gather(
            client.put(f"{owner_path}/status", headers=owner, json={"enabled": False}),
            client.put(f"{other_path}/status", headers=other, json={"enabled": False}),
        )
        assert sorted(item.status_code for item in concurrent) == [204, 409]

    async with open_resources(config) as resources, resources.sessions.begin() as db:
        for user in await db.scalars(
            select(User).where(
                User.username.in_(
                    f"rbac-{browser}" for browser in ("chromium", "firefox", "webkit", "probe")
                )
            )
        ):
            user.enabled = True
        # Isolate browser suites from each other's per-account login budgets.
        for browser in ("chromium", "firefox", "webkit"):
            for name, role in (
                ("task-admin", SUPER_ADMIN),
                ("task-viewer", SYSTEM_VIEWER),
                ("project-navigation", SUPER_ADMIN),
                ("project-owner", SUPER_ADMIN),
                ("project-viewer", SYSTEM_VIEWER),
            ):
                browser_user = uuid4()
                db.add(
                    User(
                        id=browser_user,
                        username=f"{name}-{browser}",
                        password_hash=browser_hash,
                        enabled=True,
                        is_admin=False,
                        created_at=datetime.now(UTC),
                    )
                )
                await db.flush()
                db.add(UserRole(user_id=browser_user, role_id=builtins[role]))
    print(
        "RBAC integration passed: role CRUD, multi-role union, stale-token revocation, "
        "vertical and horizontal denial, built-ins, and concurrent last-admin guard."
    )


asyncio.run(main())
