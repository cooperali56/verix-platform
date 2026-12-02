"""Exercise account lifecycle and concurrent recovery against the disposable stack."""

import asyncio
import os
from hashlib import sha256
from hmac import digest as keyed_digest
from secrets import token_hex, token_urlsafe

from httpx import ASGITransport, AsyncClient, Response

from verix.core.config import Settings
from verix.infrastructure.resources import open_resources
from verix.main import create_app

PREFIX = "/api/v1/identity"


def expect(response: Response, status: int) -> Response:
    if response.status_code != status:
        raise AssertionError(
            f"{response.request.method} {response.request.url.path}: "
            f"expected {status}, got {response.status_code}"
        )
    return response


async def main() -> None:
    config = Settings.model_validate({})
    app = create_app(config)
    csrf = {"Origin": config.auth_origin, "X-Verix-CSRF": "1"}
    initial, changed, recovered = (token_urlsafe(24) for _ in range(3))
    code = token_hex(32)
    digest = sha256(code.encode()).hexdigest()
    browser_password = os.environ["VERIX_E2E_PASSWORD"]

    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url=config.auth_origin) as client,
    ):

        async def login(username: str, password: str, status: int = 200) -> dict[str, str]:
            result = expect(
                await client.post(
                    f"{PREFIX}/login",
                    headers=csrf,
                    json={
                        "username": username,
                        "password": password,
                    },
                ),
                status,
            )
            client.cookies.clear()
            if status != 200:
                return {}
            return {"Authorization": "Bearer " + result.json()["access_token"]}

        async def request(
            method: str,
            path: str,
            status: int,
            headers: dict[str, str] | None = None,
            data: object = None,
        ) -> Response:
            return expect(
                await client.request(method, PREFIX + path, headers=headers, json=data), status
            )

        admin = await login("rbac-chromium", browser_password)
        viewer = await login("rbac-assignee-chromium", browser_password)
        await request("GET", "/users", 401)
        await request("GET", "/users", 403, viewer)
        await request("POST", "/users", 403, viewer, {"username": "qa-account", "digest": digest})
        create = await request(
            "POST",
            "/users",
            201,
            admin,
            {
                "username": "QA-ACCOUNT",
                "display_name": "Account lifecycle",
                "digest": digest,
            },
        )
        user = create.json()
        assert user["username"] == "qa-account" and user["roles"] == []
        assert {"password", "password_hash", "digest", "reset_digest", "code"}.isdisjoint(user)
        assert create.headers["Cache-Control"] == "no-store"
        user_id = user["id"]
        path = f"/users/{user_id}"
        member = f"/members/{user_id}"
        await request("GET", path, 403, viewer)
        await request("PUT", path, 403, viewer, {"username": "forbidden"})
        await request("PUT", path + "/password-reset", 403, viewer, {"digest": digest})
        await request(
            "PUT", path, 200, admin, {"username": "qa-account", "display_name": "QA Member"}
        )
        listing = await request(
            "GET", "/users?q=QA%20Member&enabled=true&limit=1&offset=0", 200, admin
        )
        assert listing.json()["total"] == 1 and listing.json()["items"][0]["id"] == user_id
        assert (await request("GET", "/users?q=%25&limit=1", 200, admin)).json()["total"] == 0
        assert (await request("GET", "/users?limit=1&offset=1", 200, admin)).json()["offset"] == 1
        roles = (await request("GET", "/roles", 200, admin)).json()["roles"]
        role = next(row["id"] for row in roles if row["name"] == "system-viewer")
        super_role = next(row["id"] for row in roles if row["name"] == "super-admin")
        await request("PUT", member + "/roles", 409, admin, {"roles": [super_role]})
        await request("PUT", member + "/roles", 204, admin, {"roles": [role]})
        found = await request("GET", f"/users?role_id={role}&q=qa-account", 200, admin)
        assert found.json()["total"] == 1
        await request(
            "POST",
            "/recover",
            403,
            data={
                "username": "qa-account",
                "code": code,
                "new_password": initial,
            },
        )
        await request(
            "POST",
            "/recover",
            204,
            csrf,
            {
                "username": "qa-account",
                "code": code,
                "new_password": initial,
            },
        )
        await login("qa-account", token_urlsafe(24), 401)
        first = await login("qa-account", initial)
        second = await login("qa-account", initial)
        profile = (
            await request("PUT", "/profile", 200, first, {"display_name": "My profile"})
        ).json()
        assert profile["display_name"] == "My profile"
        sessions = (await request("GET", "/profile/sessions", 200, first)).json()
        assert len(sessions) == 2
        other = next(row["id"] for row in sessions if not row["current"])
        await request("DELETE", f"/profile/sessions/{other}", 404, viewer)
        await request("DELETE", f"/profile/sessions/{other}", 204, first)
        await request("GET", "/me", 401, second)
        await request("DELETE", "/profile/sessions", 204, first)
        await request(
            "PUT",
            "/profile/password",
            400,
            first,
            {
                "current_password": token_urlsafe(24),
                "new_password": changed,
            },
        )
        # Clear only the disposable probe's elapsed attempt budget between lifecycle stages.
        async with open_resources(config) as resources:
            key = bytes.fromhex(config.auth_signing_key.get_secret_value())
            limit_key = keyed_digest(key, b"qa-account", "sha256").hex()
            await resources.redis.delete(f"identity:login:{limit_key}")
        second = await login("qa-account", initial)
        await request(
            "PUT",
            "/profile/password",
            204,
            first,
            {
                "current_password": initial,
                "new_password": changed,
            },
        )
        await request("GET", "/me", 200, first)
        await request("GET", "/me", 401, second)
        await request("PUT", member + "/status", 204, admin, {"enabled": False})
        await request("GET", "/me", 401, first)
        disabled = await request("GET", "/users?enabled=false&q=qa-account", 200, admin)
        assert disabled.json()["total"] == 1
        await request("PUT", member + "/status", 204, admin, {"enabled": True})
        fresh = await login("qa-account", changed)
        reset_code = token_hex(32)
        await request(
            "PUT",
            path + "/password-reset",
            204,
            admin,
            {
                "digest": sha256(reset_code.encode()).hexdigest(),
            },
        )
        await request("GET", "/me", 401, fresh)
        await login("qa-account", changed, 401)
        async with open_resources(config) as resources:
            await resources.redis.delete(f"identity:login:{limit_key}")
        payload = {"username": "qa-account", "code": reset_code, "new_password": recovered}
        results = await asyncio.gather(
            *(client.post(f"{PREFIX}/recover", headers=csrf, json=payload) for _ in range(2))
        )
        assert sorted(result.status_code for result in results) == [204, 400]
        history = (await request("GET", path + "/logins", 200, admin)).json()
        assert {item["success"] for item in history} == {False, True}
        assert all(set(item) == {"occurred_at", "success"} for item in history)

    print(
        "Accounts integration passed: pagination, filters, profile, scope, credentials, "
        "login records, concurrent redemption and session revocation."
    )


asyncio.run(main())
