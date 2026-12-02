"""Verify audit persistence, redaction, rollback and authorization in the disposable stack."""

import asyncio
import os
from secrets import token_urlsafe

from httpx import ASGITransport, AsyncClient, Response
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from verix.core.config import Settings
from verix.infrastructure.resources import open_resources
from verix.main import create_app

PREFIX = "/api/v1"


def check(response: Response, status: int) -> Response:
    if response.status_code != status:
        raise AssertionError(
            f"{response.request.method} {response.request.url.path}: "
            f"expected {status}, got {response.status_code}"
        )
    return response


async def main() -> None:
    config = Settings.model_validate({})
    app = create_app(config)
    password = os.environ["VERIX_E2E_PASSWORD"]
    csrf = {"Origin": config.auth_origin, "X-Verix-CSRF": "1"}
    async with (
        app.router.lifespan_context(app),
        open_resources(config) as resources,
        AsyncClient(
            transport=ASGITransport(app=app, client=("192.0.2.70", 3000)),
            base_url=config.auth_origin,
        ) as client,
    ):

        async def login(name: str) -> dict[str, str]:
            result = check(
                await client.post(
                    f"{PREFIX}/identity/login",
                    headers=csrf,
                    json={
                        "username": name,
                        "password": password,
                    },
                ),
                200,
            )
            client.cookies.clear()
            return {"Authorization": "Bearer " + result.json()["access_token"]}

        owner = await login("rbac-probe")
        viewer = await login("rbac-assignee-webkit")
        path = f"{PREFIX}/audit/events"
        check(await client.get(path), 401)
        denied = check(await client.get(path, headers=viewer), 403)
        check(await client.get(f"{PREFIX}/audit/export", headers=viewer), 403)
        check(
            await client.get(
                path,
                headers=owner,
                params={
                    "start": "2026-11-30T00:00:00Z",
                    "end": "2026-11-01T00:00:00Z",
                },
            ),
            422,
        )

        async def events(**params: object):
            response = await client.get(path, headers=owner, params=params)
            return check(response, 200).json()

        login_events = await events(category="login", module="auth", action="auth.login", limit=1)
        assert login_events["total"] > 1 and len(login_events["items"]) == 1
        row = login_events["items"][0]
        page = await events(category="login", module="auth", action="auth.login", limit=1, offset=1)
        assert page["items"][0]["id"] != row["id"]
        assert (await events(actor_id=row["actor_id"], outcome="success"))["total"] > 0
        assert (await events(start="2999-01-01T00:00:00Z"))["total"] == 0
        data = check(await client.get(f"{path}/{row['id']}", headers=owner), 200).json()
        assert data["id"] == row["id"] and data["source_ip"] == "192.0.2.70"
        check(await client.delete(f"{path}/{row['id']}", headers=owner), 405)
        security = await events(category="security", action="access.denied")
        assert any(
            item["request_id"] == denied.headers["X-Request-ID"] for item in security["items"]
        )
        for code in (
            "auth.login",
            "auth.refresh_replay",
            "user.create",
            "profile.password",
            "role.create",
            "config.update",
            "user.reset",
            "session.revoke",
        ):
            assert (await events(action=code, limit=1))["total"] > 0, code

        private = token_urlsafe(24)
        profile = check(
            await client.put(
                f"{PREFIX}/identity/profile", headers=owner, json={"display_name": private}
            ),
            200,
        )
        updated = await events(action="profile.update", limit=1)
        assert updated["items"][0]["request_id"] == profile.headers["X-Request-ID"]
        assert updated["items"][0]["after"]["display_name"] == "[REDACTED]"
        export = check(await client.get(f"{PREFIX}/audit/export", headers=owner), 200)
        assert export.headers["Content-Type"].startswith("application/x-ndjson")
        assert private not in export.text and password not in export.text
        assert (await events(action="audit.export", limit=1))["total"] > 0

        for query in (
            "UPDATE audit_events SET module = 'other'",
            "DELETE FROM audit_events",
            "TRUNCATE audit_events",
        ):
            try:
                async with resources.sessions.begin() as db:
                    await db.execute(text(query))
            except DBAPIError as exc:
                assert "append-only" in str(exc.orig)
            else:
                raise AssertionError("Audit table accepted a mutation")

        async with resources.sessions.begin() as db:
            await db.execute(
                text("""
                CREATE FUNCTION qa_reject_audit_write() RETURNS trigger LANGUAGE plpgsql AS $$
                BEGIN
                    IF (NEW.action = 'role.create' AND NEW.outcome = 'success')
                       OR NEW.action = 'audit.export' THEN
                        RAISE EXCEPTION 'Injected audit insert failure';
                    END IF;
                    RETURN NEW;
                END;
                $$
            """)
            )
            await db.execute(
                text("""
                CREATE TRIGGER qa_reject_audit_write BEFORE INSERT ON audit_events
                FOR EACH ROW EXECUTE FUNCTION qa_reject_audit_write()
            """)
            )
        try:
            failed = check(
                await client.post(
                    f"{PREFIX}/identity/roles",
                    headers=owner,
                    json={"name": "Audit rollback check", "permissions": []},
                ),
                500,
            )
            roles = check(await client.get(f"{PREFIX}/identity/roles", headers=owner), 200).json()
            assert all(role["name"] != "Audit rollback check" for role in roles["roles"])
            logged = (await events(action="role.create", outcome="failure", limit=1))["items"]
            assert logged[0]["request_id"] == failed.headers["X-Request-ID"]
            unavailable = check(await client.get(f"{PREFIX}/audit/export", headers=viewer), 503)
            assert unavailable.json()["code"] == "service_unavailable"

        finally:
            async with resources.sessions.begin() as db:
                await db.execute(text("DROP TRIGGER qa_reject_audit_write ON audit_events"))
                await db.execute(text("DROP FUNCTION qa_reject_audit_write()"))
    print(
        "Audit integration passed: coverage, filters, paging, export, redaction, "
        "append-only, rollback, failure recording unavailable response."
    )


asyncio.run(main())
