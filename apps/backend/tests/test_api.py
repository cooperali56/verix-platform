from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from unittest.mock import AsyncMock, MagicMock
from uuid import UUID

from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError
from pytest import MonkeyPatch, mark, raises
from redis.asyncio import Redis
from redis.exceptions import RedisError
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

from verix import main
from verix.core.config import Settings
from verix.infrastructure.broker import Broker, BrokerUnavailable
from verix.infrastructure.resources import Resources
from verix.modules.identity.permissions import Permission
from verix.shared.pagination import Page, PageQuery


@asynccontextmanager
async def client_for(app: FastAPI) -> AsyncGenerator[AsyncClient]:
    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        yield client


@mark.asyncio
async def test_live_and_openapi_do_not_require_connections(config: Settings) -> None:
    async with client_for(main.create_app(config)) as client:
        live = await client.get("/health/live", headers={"X-Request-ID": "attacker-supplied-id"})
        assert live.status_code == 200
        assert live.json() == {"status": "alive"}
        assert UUID(live.headers["X-Request-ID"]).version == 4
        schema = (await client.get("/openapi.json")).json()
        assert schema["info"]["version"] == main.API_VERSION
        assert set(schema["paths"]) == {
            "/api/v1/identity/login",
            "/api/v1/identity/logout",
            "/api/v1/identity/refresh",
            "/api/v1/identity/me",
            "/api/v1/identity/users",
            "/api/v1/identity/users/{user_id}",
            "/api/v1/identity/users/{user_id}/password-reset",
            "/api/v1/identity/users/{user_id}/logins",
            "/api/v1/identity/recover",
            "/api/v1/identity/profile",
            "/api/v1/identity/profile/password",
            "/api/v1/identity/profile/sessions",
            "/api/v1/identity/profile/sessions/{session_id}",
            "/api/v1/identity/profile/logins",
            "/api/v1/identity/roles",
            "/api/v1/identity/roles/{role_id}",
            "/api/v1/identity/roles/{role_id}/users",
            "/api/v1/identity/roles/{role_id}/status",
            "/api/v1/identity/permissions",
            "/api/v1/identity/permissions/{code}",
            "/api/v1/identity/members",
            "/api/v1/identity/members/{user_id}",
            "/api/v1/identity/members/{user_id}/roles",
            "/api/v1/identity/members/{user_id}/status",
            "/health/live",
            "/health/ready",
            "/api/v1/audit/events",
            "/api/v1/audit/events/{event_id}",
            "/api/v1/audit/catalog",
            "/api/v1/audit/export",
            "/api/v1/system/health",
            "/api/v1/system/defaults",
            "/api/v1/system/version",
            "/api/v1/system/configuration",
            "/api/v1/system/events",
            "/api/v1/projects",
            "/api/v1/projects/{project_id}",
            "/api/v1/tasks",
            "/api/v1/tasks/catalog",
            "/api/v1/tasks/events",
            "/api/v1/tasks/schedules",
            "/api/v1/tasks/schedules/{kind}",
            "/api/v1/tasks/status",
            "/api/v1/tasks/{task_id}",
            "/api/v1/tasks/{task_id}/cancel",
            "/api/v1/tasks/{task_id}/retry",
            # AI Hub 资产/能力/资源/Run 契约（Batch 02）
            "/api/v1/ai/assets",
            "/api/v1/ai/assets/import-skill",
            "/api/v1/ai/assets/{asset_id}",
            "/api/v1/ai/assets/{asset_id}/draft",
            "/api/v1/ai/assets/{asset_id}/publish",
            "/api/v1/ai/assets/{asset_id}/versions",
            "/api/v1/ai/capabilities",
            "/api/v1/ai/capabilities/{capability_id}",
            "/api/v1/ai/capabilities/{capability_id}/versions",
            "/api/v1/ai/capabilities/{capability_id}/publish",
            "/api/v1/ai/resources",
            "/api/v1/ai/resources/{resource_id}",
            "/api/v1/ai/resources/{resource_id}/test",
            "/api/v1/ai/runs",
            "/api/v1/ai/runs/{run_id}",
            "/api/v1/ai/runs/{run_id}/cancel",
            "/api/v1/ai/runs/{run_id}/events",
            "/api/v1/ai/assets/{asset_id}/export",
            # AI Builder（Batch 03）
            "/api/v1/ai/builder/workspaces",
            "/api/v1/ai/builder/workspaces/{workspace_id}",
            "/api/v1/ai/builder/workspaces/{workspace_id}/messages",
            "/api/v1/ai/builder/workspaces/{workspace_id}/assets",
            "/api/v1/ai/builder/workspaces/{workspace_id}/plans",
            "/api/v1/ai/builder/runs/{run_id}",
            "/api/v1/ai/builder/runs/{run_id}/cancel",
            "/api/v1/ai/builder/runs/{run_id}/events",
            "/api/v1/ai/builder/workspaces/{workspace_id}/evidence",
            # AI 业务集成（Batch 04）
            "/api/v1/ai/integration/scenes",
            "/api/v1/ai/integration/scenes/{scene_key}/capabilities",
            "/api/v1/ai/integration/scenes/{scene_key}/execute",
            "/api/v1/ai/integration/bindings",
            "/api/v1/ai/integration/bindings/{scene_key}",
            "/api/v1/ai/integration/candidates/{candidate_id}",
            "/api/v1/ai/integration/candidates/{candidate_id}/adopt",
            "/api/v1/ai/integration/candidates/{candidate_id}/reject",
            "/api/v1/ai/integration/feedback",
            "/api/v1/ai/integration/trace",
            "/api/v1/ai/integration/adapters",
            # 评测与观测（Batch 05）
            "/api/v1/ai/eval/datasets",
            "/api/v1/ai/eval/datasets/{dataset_id}",
            "/api/v1/ai/eval/datasets/{dataset_id}/versions",
            "/api/v1/ai/eval/datasets/{dataset_id}/suggest-samples",
            "/api/v1/ai/eval/dataset-versions/{version_id}/publish",
            "/api/v1/ai/eval/dataset-versions/{version_id}/samples",
            "/api/v1/ai/eval/evaluators",
            "/api/v1/ai/eval/experiments",
            "/api/v1/ai/eval/experiments/{experiment_id}",
            "/api/v1/ai/eval/experiments/{experiment_id}/results",
            "/api/v1/ai/eval/experiments/{experiment_id}/cancel",
            "/api/v1/ai/eval/experiments/{candidate_id}/compare/{baseline_id}",
            "/api/v1/ai/eval/quality-policies",
            "/api/v1/ai/eval/quality-checks",
            "/api/v1/ai/eval/stats",
            "/api/v1/ai/eval/results/{result_id}/review",
        }
        events = schema["paths"]["/api/v1/system/events"]["get"]["responses"]["200"]["content"]
        assert "text/event-stream" in events
        assert "503" in schema["paths"]["/health/ready"]["get"]["responses"]
        assert {"get", "post"} <= set(schema["paths"]["/api/v1/ai/capabilities"])
        assert {"get", "patch", "delete"} <= set(
            schema["paths"]["/api/v1/ai/capabilities/{capability_id}"]
        )
        assert {"get", "patch", "delete"} <= set(schema["paths"]["/api/v1/ai/assets/{asset_id}"])
        assert {"get", "patch", "delete"} <= set(
            schema["paths"]["/api/v1/ai/resources/{resource_id}"]
        )


@mark.asyncio
async def test_readiness_declares_each_dependency(
    config: Settings, monkeypatch: MonkeyPatch
) -> None:
    async def isolated_audit(*args: object, **kwargs: object) -> None:
        return None

    monkeypatch.setattr(main, "independent_event", isolated_audit)
    state = (True, True, True)

    async def check(resources: Resources, budget_seconds: int) -> tuple[bool, bool, bool]:
        return state

    monkeypatch.setattr(main, "check_dependencies", check)
    async with client_for(main.create_app(config)) as client:
        assert (await client.get("/health/ready")).json()["status"] == "ready"
        state = (True, False, True)
        response = await client.get("/health/ready")
        assert response.status_code == 503
        assert response.json() == {
            "status": "unavailable",
            "dependencies": {"postgres": True, "redis": False, "rabbitmq": True},
        }
        assert (await client.get("/health/live")).status_code == 200
        assert (await client.get("/api/v1/system/health")).status_code == 401
        assert (await client.get("/api/v1/system/events")).status_code == 401


@mark.asyncio
@mark.parametrize(
    ("broker_ok", "redis_ok"), [(True, True), (False, True), (True, False), (False, False)]
)
async def test_task_status_only_probes_broker_and_heartbeats(
    config: Settings, monkeypatch: MonkeyPatch, broker_ok: bool, redis_ok: bool
) -> None:
    require = AsyncMock()
    queue_counts = MagicMock()
    queue_counts.tuples.return_value.all.return_value = [("maintenance", 2)]
    count_tasks = AsyncMock(return_value=queue_counts)
    connect = MagicMock(side_effect=AssertionError("Unexpected PostgreSQL health probe"))
    ping = AsyncMock(side_effect=AssertionError("Unexpected Redis PING"))
    broker = AsyncMock(side_effect=None if broker_ok else BrokerUnavailable)
    heartbeat = AsyncMock(return_value=[b"1", None], side_effect=None if redis_ok else RedisError)
    monkeypatch.setattr(main.Rbac, "require", require)
    monkeypatch.setattr(AsyncSession, "execute", count_tasks)
    monkeypatch.setattr(AsyncEngine, "connect", connect)
    monkeypatch.setattr(Broker, "check", broker)
    monkeypatch.setattr(Redis, "ping", ping)
    monkeypatch.setattr(Redis, "mget", heartbeat)

    async with client_for(main.create_app(config)) as client:
        response = await client.get(
            "/api/v1/tasks/status", headers={"Authorization": "Bearer test-only"}
        )

    assert response.status_code == 200
    assert response.headers["Cache-Control"] == "no-store"
    assert response.json() == {
        "worker": redis_ok,
        "beat": False,
        "broker": broker_ok,
        "redis": redis_ok,
        "queues": [{"name": "health", "pending": 0}, {"name": "maintenance", "pending": 2}],
    }
    require.assert_awaited_once_with("test-only", Permission.TASK_READ)
    count_tasks.assert_awaited_once()
    broker.assert_awaited_once()
    heartbeat.assert_awaited_once_with("verix:tasks:worker", "verix:tasks:beat")
    connect.assert_not_called()
    ping.assert_not_called()


@mark.asyncio
async def test_validation_http_and_unexpected_errors_are_safe(config: Settings) -> None:
    app = main.create_app(config)

    @app.get(main.API_V1_PREFIX + "/fixture/{item}")
    async def fixture_route(item: int) -> Page[int]:
        if item == 0:
            raise RuntimeError("untrusted exception detail")
        return Page[int](items=[item], total=1, limit=20, offset=0)

    async with client_for(app) as client:
        assert (await client.get("/api/v1/fixture/1")).json()["items"] == [1]
        for path, status, code in (
            ("/api/v1/fixture/private-input", 422, "validation_error"),
            ("/missing", 404, "not_found"),
            ("/api/v1/fixture/0", 500, "internal_error"),
        ):
            response = await client.get(path)
            assert response.status_code == status
            assert response.json()["code"] == code
            assert response.json()["request_id"] == response.headers["X-Request-ID"]
            assert set(response.json()) == {"code", "message", "request_id"}
            assert "private-input" not in response.text
            assert "untrusted exception detail" not in response.text

        response = await client.post("/api/v1/fixture/1")
        assert response.status_code == 405
        assert response.headers["Allow"] == "GET"
        assert response.json()["code"] == "method_not_allowed"


@mark.asyncio
async def test_production_disables_interactive_schema(config: Settings) -> None:
    app = main.create_app(config.model_copy(update={"environment": "production"}))
    async with client_for(app) as client:
        assert (await client.get("/openapi.json")).status_code == 404
        assert (await client.get("/docs")).status_code == 404
        assert "/health/live" in app.openapi()["paths"]


def test_pagination_validates_bounds() -> None:
    assert PageQuery().model_dump() == {"limit": 20, "offset": 0}
    with raises(ValidationError):
        PageQuery(limit=101, offset=-1)
