"""Exercise identity against the disposable CI PostgreSQL and Redis services."""

import asyncio
import os
from datetime import UTC, datetime, timedelta
from secrets import token_bytes, token_urlsafe
from uuid import uuid4

from httpx import ASGITransport, AsyncClient, Response
from sqlalchemy import select, update

from verix.admin import initialize_admin
from verix.core.config import Settings
from verix.infrastructure.resources import open_resources
from verix.main import create_app
from verix.modules.identity.credentials import PASSWORDS
from verix.modules.identity.models import AuthSession, RefreshToken, Role, User, UserRole
from verix.modules.identity.permissions import SYSTEM_VIEWER, Permission
from verix.modules.identity.tokens import AccessTokens, refresh_digest

PREFIX = "/api/v1/identity"
COOKIE = "verix_refresh"


def expect_status(response: Response, expected: int) -> None:
    if response.status_code != expected:
        raise AssertionError(f"Expected {expected}, received {response.status_code}")


async def main() -> None:
    config = Settings.model_validate({})
    browser_password = os.environ["VERIX_E2E_PASSWORD"]
    password = token_urlsafe(24)
    password_hash = PASSWORDS.hash(password)
    first_admin, duplicate = "p05-bootstrap", "p05-bootstrap-repeat"
    assert await initialize_admin(config, first_admin, password_hash)
    assert not await initialize_admin(config, duplicate, password_hash)
    csrf = {"Origin": config.auth_origin, "X-Verix-CSRF": "1"}
    app = create_app(config)
    async with open_resources(config) as resources, resources.sessions.begin() as db:
        for username in ("p05-disabled", "p05-limited", "p05-concurrent"):
            db.add(
                User(
                    id=uuid4(),
                    username=username,
                    password_hash=password_hash,
                    enabled=username != "p05-disabled",
                    is_admin=False,
                    created_at=datetime.now(UTC),
                )
            )
        browser_hash = PASSWORDS.hash(browser_password)
        viewer = await db.scalar(select(Role.id).where(Role.name == SYSTEM_VIEWER))
        assert viewer is not None
        for browser in ("chromium", "firefox", "webkit"):
            user_id = uuid4()
            db.add(
                User(
                    id=user_id,
                    username=f"p05-{browser}",
                    password_hash=browser_hash,
                    enabled=True,
                    is_admin=False,
                    created_at=datetime.now(UTC),
                )
            )

            await db.flush()
            db.add(UserRole(user_id=user_id, role_id=viewer))

    async with (
        app.router.lifespan_context(app),
        open_resources(config) as resources,
        AsyncClient(transport=ASGITransport(app=app), base_url=config.auth_origin) as client,
        AsyncClient(transport=ASGITransport(app=app), base_url=config.auth_origin) as separate,
    ):
        login = {"username": first_admin.upper(), "password": password}
        expect_status(await client.get(f"{PREFIX}/me"), 401)
        expect_status(await client.post(f"{PREFIX}/login", json=login), 403)
        expect_status(
            await client.post(
                f"{PREFIX}/login",
                headers={
                    **csrf,
                    "Origin": "https://other.invalid",
                },
                json=login,
            ),
            403,
        )
        expect_status(await client.post(f"{PREFIX}/register", headers=csrf, json=login), 404)
        denied = await client.post(
            f"{PREFIX}/login",
            headers=csrf,
            json={
                "username": first_admin,
                "password": token_urlsafe(24),
            },
        )
        disabled = await client.post(
            f"{PREFIX}/login",
            headers=csrf,
            json={
                "username": "p05-disabled",
                "password": password,
            },
        )
        unknown = await client.post(
            f"{PREFIX}/login",
            headers=csrf,
            json={
                "username": "p05-unknown",
                "password": password,
            },
        )
        for response in (denied, disabled, unknown):
            expect_status(response, 401)
            assert response.json()["code"] == denied.json()["code"] == "unauthenticated"
            assert response.json()["message"] == denied.json()["message"]
        for _ in range(5):
            expect_status(
                await client.post(
                    f"{PREFIX}/login",
                    headers=csrf,
                    json={
                        "username": "p05-limited",
                        "password": token_urlsafe(24),
                    },
                ),
                401,
            )
        limited = await client.post(
            f"{PREFIX}/login",
            headers=csrf,
            json={
                "username": "P05-LIMITED",
                "password": password,
            },
        )
        expect_status(limited, 429)
        assert 0 < int(limited.headers["Retry-After"]) <= 60

        signed_in = await client.post(f"{PREFIX}/login", headers=csrf, json=login)
        expect_status(signed_in, 200)
        cookie_header = signed_in.headers["Set-Cookie"].lower()
        assert all(flag in cookie_header for flag in ("httponly", "samesite=strict", "path=/"))
        assert "domain=" not in cookie_header
        assert signed_in.headers["Cache-Control"] == "no-store"
        previous = client.cookies[COOKIE]
        access = signed_in.json()["access_token"]
        assert "refresh_token" not in signed_in.json()
        async with resources.sessions() as db:
            stored = await db.get(RefreshToken, refresh_digest(previous))
            assert stored is not None
            session_id = stored.session_id
            stored_user = await db.scalar(select(User).where(User.username == first_admin))
            assert stored_user and stored_user.password_hash
            assert stored_user.password_hash.startswith("$argon2id$")
            user_id = stored_user.id
        me = await client.get(f"{PREFIX}/me", headers={"Authorization": f"Bearer {access}"})
        expect_status(me, 200)
        assert me.json() == {
            "id": str(user_id),
            "username": first_admin,
            "is_admin": True,
            "permissions": sorted(Permission),
        }

        now = datetime.now(UTC)
        forged = AccessTokens(token_bytes(32)).issue(
            user_id, session_id, now, now + timedelta(hours=1)
        )
        key = bytes.fromhex(config.auth_signing_key.get_secret_value())
        expired = AccessTokens(key).issue(user_id, session_id, now - timedelta(hours=1), now)
        for rejected in (forged, expired):
            expect_status(
                await client.get(
                    f"{PREFIX}/me",
                    headers={
                        "Authorization": f"Bearer {rejected}",
                    },
                ),
                401,
            )
        expect_status(
            await client.post(f"{PREFIX}/refresh", headers={"Origin": config.auth_origin}), 403
        )
        rotated = await client.post(f"{PREFIX}/refresh", headers=csrf)
        expect_status(rotated, 200)
        assert client.cookies[COOKIE] != previous
        fresh_access = rotated.json()["access_token"]
        separate.cookies.set(COOKIE, previous)
        expect_status(await separate.post(f"{PREFIX}/refresh", headers=csrf), 401)
        expect_status(
            await client.get(
                f"{PREFIX}/me",
                headers={
                    "Authorization": f"Bearer {fresh_access}",
                },
            ),
            401,
        )
        expect_status(await client.post(f"{PREFIX}/refresh", headers=csrf), 401)

        signed_in = await client.post(f"{PREFIX}/login", headers=csrf, json=login)
        expect_status(signed_in, 200)
        access = signed_in.json()["access_token"]
        logout_cookie = client.cookies[COOKIE]
        expect_status(await client.post(f"{PREFIX}/logout", headers=csrf), 204)
        assert COOKIE not in client.cookies
        expect_status(await client.post(f"{PREFIX}/logout", headers=csrf), 204)
        expect_status(
            await client.get(f"{PREFIX}/me", headers={"Authorization": f"Bearer {access}"}), 401
        )
        separate.cookies.set(COOKIE, logout_cookie)
        expect_status(await separate.post(f"{PREFIX}/refresh", headers=csrf), 401)

        signed_in = await client.post(f"{PREFIX}/login", headers=csrf, json=login)
        expect_status(signed_in, 200)
        access = signed_in.json()["access_token"]
        async with resources.sessions.begin() as db:
            await db.execute(update(User).where(User.id == user_id).values(enabled=False))
        expect_status(
            await client.get(f"{PREFIX}/me", headers={"Authorization": f"Bearer {access}"}), 401
        )
        expect_status(await client.post(f"{PREFIX}/refresh", headers=csrf), 401)

        concurrent_login = {"username": "p05-concurrent", "password": password}
        expect_status(
            await client.post(f"{PREFIX}/login", headers=csrf, json=concurrent_login), 200
        )
        old_cookie = client.cookies[COOKIE]
        separate.cookies.set(COOKIE, old_cookie)
        results = await asyncio.gather(
            client.post(f"{PREFIX}/refresh", headers=csrf),
            separate.post(f"{PREFIX}/refresh", headers=csrf),
        )
        assert sorted(response.status_code for response in results) == [200, 401]
        access = next(
            response.json()["access_token"] for response in results if response.is_success
        )
        expect_status(
            await client.get(f"{PREFIX}/me", headers={"Authorization": f"Bearer {access}"}), 401
        )

        signed_in = await client.post(f"{PREFIX}/login", headers=csrf, json=concurrent_login)
        expect_status(signed_in, 200)
        async with resources.sessions.begin() as db:
            token = await db.get(RefreshToken, refresh_digest(client.cookies[COOKIE]))
            assert token
            session = await db.get(AuthSession, token.session_id)
            assert session
            session.expires_at = datetime.now(UTC) - timedelta(seconds=1)
        expect_status(await client.post(f"{PREFIX}/refresh", headers=csrf), 401)

    production_config = Settings.model_validate(
        {
            **config.model_dump(),
            "environment": "production",
            "auth_origin": "https://verix.example",
        }
    )
    production = create_app(production_config)
    async with (
        production.router.lifespan_context(production),
        AsyncClient(
            transport=ASGITransport(app=production), base_url=production_config.auth_origin
        ) as client,
    ):
        response = await client.post(
            f"{PREFIX}/login",
            json=concurrent_login,
            headers={
                **csrf,
                "Origin": production_config.auth_origin,
            },
        )
        expect_status(response, 200)
        header = response.headers["Set-Cookie"]
        assert header.startswith("__Host-verix_refresh=")
        assert all(flag in header for flag in ("Secure", "HttpOnly", "Path=/", "SameSite=strict"))
    print(
        "Identity integration passed: bootstrap, login, cookie/CSRF, rate limits, JWT, "
        "rotation, replay, logout, disabled users, absolute expiry."
    )


asyncio.run(main())
