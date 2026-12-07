"""Validate configuration behavior in the disposable PostgreSQL and Redis stack."""

import asyncio
import os
import sys
from secrets import token_urlsafe

from httpx import ASGITransport, AsyncClient, Response

from verix.core.config import Settings
from verix.infrastructure.resources import open_resources
from verix.main import create_app
from verix.modules.system.configuration import CACHE_PREFIX
from verix.modules.system.models import ConfigChange

PREFIX = "/api/v1/system"


def require(response: Response, status: int) -> Response:
    if response.status_code != status:
        raise AssertionError(
            f"{response.request.url.path}: expected {status}, got {response.status_code}"
        )
    return response


async def main() -> None:
    config = Settings.model_validate({})
    app = create_app(config)
    async with (
        app.router.lifespan_context(app),
        open_resources(config) as resources,
        AsyncClient(transport=ASGITransport(app=app), base_url=config.auth_origin) as client,
    ):
        public = require(await client.get(f"{PREFIX}/defaults"), 200).json()
        assert set(public) == {
            "version",
            "platform_name",
            "default_locale",
            "default_theme",
            "default_density",
        }
        if sys.argv[1:] == ["restart"]:
            assert public["platform_name"] == "VERIX Restart Check"
            assert await resources.redis.get(f"{CACHE_PREFIX}{public['version']}")
            print("Configuration restored after backend and Redis restart.")
            return

        csrf = {"Origin": config.auth_origin, "X-Verix-CSRF": "1"}

        async def login(username: str) -> dict[str, str]:
            result = require(
                await client.post(
                    "/api/v1/identity/login",
                    headers=csrf,
                    json={
                        "username": username,
                        "password": os.environ["VERIX_E2E_PASSWORD"],
                    },
                ),
                200,
            )
            client.cookies.clear()
            return {"Authorization": "Bearer " + result.json()["access_token"]}

        owner = await login("rbac-probe")
        # The RBAC probe seeds this account with SYSTEM_VIEWER; do not rely on
        # browser E2E side effects to grant system:read.
        viewer = await login("task-viewer-firefox")
        endpoint = f"{PREFIX}/configuration"

        async def change(
            version: int,
            changes: dict[str, str | int | None],
            *,
            confirmed: bool = False,
            headers: dict[str, str] = owner,
        ) -> Response:
            return await client.put(
                endpoint,
                headers=headers,
                json={
                    "version": version,
                    "changes": changes,
                    "confirm_security": confirmed,
                },
            )

        require(await client.get(endpoint), 401)
        require(await client.get(endpoint, headers=viewer), 403)
        require(
            await change(public["version"], {"platform_name": "Forbidden"}, headers=viewer), 403
        )
        require(await client.get(f"{PREFIX}/version", headers=viewer), 200)
        config_response = require(await client.get(endpoint, headers=owner), 200).json()
        version = config_response["version"]
        assert config_response["values"]["login_attempts"] == 5
        assert await resources.redis.get(f"{CACHE_PREFIX}{version}")
        for bad in (
            {"login_attempts": 6},
            {"login_attempts": "2"},
            {"default_theme": "violet"},
            {"jwt_signing_key": "forbidden"},
            {"platform_name": " \t "},
        ):
            require(await change(version, bad, confirmed=True), 422)
        require(await change(version, {"login_attempts": 2}), 422)
        current = require(
            await change(version, {"login_attempts": 2, "default_locale": "en-US"}, confirmed=True),
            200,
        ).json()
        assert current["version"] == version + 1
        assert not await resources.redis.get(f"{CACHE_PREFIX}{version}")
        assert (
            require(await client.get(f"{PREFIX}/defaults"), 200).json()["default_locale"] == "en-US"
        )
        async with resources.sessions() as db:
            audit = await db.get(ConfigChange, current["version"])
            assert audit and audit.before == {"login_attempts": 5, "default_locale": "zh-CN"}
            assert audit.after == {"login_attempts": 2, "default_locale": "en-US"}
            assert audit.request_id
        credentials = {"username": "unknown-" + token_urlsafe(10), "password": token_urlsafe(24)}
        for status in (401, 401, 429):
            require(
                await client.post("/api/v1/identity/login", json=credentials, headers=csrf), status
            )
        results = await asyncio.gather(
            change(current["version"], {"platform_name": "Candidate A"}),
            change(current["version"], {"platform_name": "Candidate B"}),
        )
        assert sorted(item.status_code for item in results) == [200, 409]
        winning = next(item for item in results if item.status_code == 200).json()
        current = require(
            await change(
                winning["version"],
                {
                    "login_attempts": None,
                    "default_locale": None,
                    "platform_name": "VERIX Restart Check",
                },
                confirmed=True,
            ),
            200,
        ).json()
        assert current["values"]["login_attempts"] == 5
        assert current["values"]["default_locale"] == "zh-CN"
        assert (
            require(await client.get(f"{PREFIX}/defaults"), 200).json()["platform_name"]
            == "VERIX Restart Check"
        )

    print(
        "Configuration integration passed: authorization, validation, audit, cache invalidation, "
        "concurrent writers, defaults and effective login policy."
    )


asyncio.run(main())
