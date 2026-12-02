from typing import cast

from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from pytest import MonkeyPatch, mark

from verix import main
from verix.core.config import Settings
from verix.module_manifest import ModuleManifest
from verix.modules.identity.permissions import Permission


@mark.asyncio
async def test_project_routes_require_credentials_and_validate_creation(
    config: Settings, monkeypatch: MonkeyPatch
) -> None:
    async def isolated_audit(*args: object, **kwargs: object) -> None:
        return None

    monkeypatch.setattr(main, "independent_event", isolated_audit)
    app: FastAPI = main.create_app(config)
    manifests = cast(tuple[ModuleManifest, ...], app.state.module_manifests)
    projects = next(module for module in manifests if module.key == "projects")
    assert projects.dependencies == ("identity", "audit")
    assert projects.permissions == (Permission.PROJECT_READ, Permission.PROJECT_CREATE)
    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        url = "/api/v1/projects"
        assert (await client.get(url)).status_code == 401
        assert (await client.post(url, json={"name": "Example"})).status_code == 401
        headers = {"Authorization": "Bearer syntactically-valid"}
        for body in (
            {"name": " "},
            {"name": "x" * 121},
            {"name": "Example", "description": "x" * 1001},
            {"name": "Example", "owner_id": "client-controlled"},
            {"name": "Example", "business_number": "PRJ-000001"},
        ):
            response = await client.post(url, headers=headers, json=body)
            assert response.status_code == 422
