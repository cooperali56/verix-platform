"""Batch 04 集成层单元测试（schema 兼容、映射、风险治理、权限）。"""

from __future__ import annotations

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from typing import Any
from unittest.mock import MagicMock
from uuid import uuid4

from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from pytest import MonkeyPatch, mark, raises

from verix import main
from verix.core.config import Settings
from verix.modules.ai_hub import business_adapters, integration, scenes
from verix.modules.ai_hub.contracts import InvalidConfiguration
from verix.modules.ai_hub.scenes import (
    AdoptionMode,
    OutputMapping,
    RiskLevel,
    SceneDefinition,
    SceneMode,
)
from verix.modules.identity.permissions import Permission


@asynccontextmanager
async def client_for(app: FastAPI) -> AsyncGenerator[AsyncClient]:
    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        yield client


# ---------------------------------------------------------------------------
# Schema 兼容性
# ---------------------------------------------------------------------------


def test_schema_compatible_accepts_covering_capability() -> None:
    required = {
        "type": "object",
        "properties": {
            "title": {"type": "string"},
            "steps": {"type": "array", "items": {"type": "string"}},
        },
        "required": ["title"],
    }
    provided = {
        "type": "object",
        "properties": {
            "title": {"type": "string"},
            "steps": {"type": "array", "items": {"type": "string"}},
            "extra": {"type": "integer"},
        },
        "required": ["title", "steps"],
    }
    ok, reason = scenes.schema_compatible(required, provided)
    assert ok, reason


def test_schema_compatible_rejects_type_and_missing_property() -> None:
    base = {"type": "object", "properties": {"title": {"type": "string"}}, "required": ["title"]}
    wrong_type = {
        "type": "object",
        "properties": {"title": {"type": "integer"}},
        "required": ["title"],
    }
    missing: dict[str, Any] = {"type": "object", "properties": {}, "required": []}
    not_required: dict[str, Any] = {
        "type": "object",
        "properties": {"title": {"type": "string"}},
        "required": [],
    }
    cases: list[tuple[dict[str, Any], str]] = [
        (wrong_type, "type_mismatch"),
        (missing, "missing_property"),
        (not_required, "requirement_not_required"),
    ]
    for provided, label in cases:
        ok, reason = scenes.schema_compatible(base, provided)
        assert not ok, label
        assert label.split(":")[0] in reason, (label, reason)


def test_schema_compatible_rejects_array_item_mismatch() -> None:
    ok, reason = scenes.schema_compatible(
        {"type": "array", "items": {"type": "string"}},
        {"type": "array", "items": {"type": "integer"}},
    )
    assert not ok and "items" in reason


def test_scene_binding_compatibility_checks_execution_type() -> None:
    scene = scenes.get("test.integration.echo")
    compatible = {
        "execution_type": "agent",
        "input_schema": {"type": "object", "properties": {"requirement": {"type": "string"}}},
        "output_schema": {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "steps": {"type": "array", "items": {"type": "string"}},
                "expected": {"type": "string"},
            },
            "required": ["title", "steps", "expected"],
        },
    }
    ok, _ = scenes.binding_compatible(scene, compatible)
    assert ok
    wrong = dict(compatible, execution_type="tool")
    ok, reason = scenes.binding_compatible(scene, wrong)
    assert not ok and "execution_type" in reason


# ---------------------------------------------------------------------------
# 输出映射
# ---------------------------------------------------------------------------


def test_extract_items_applies_declared_field_map_only() -> None:
    scene = scenes.get("testcase.generate")
    payload = {
        "test_cases": [
            {"title": "登录成功", "steps": ["输入"], "expected": "跳转", "priority": "P0"},
            {"title": "缺预期", "steps": ["输入"]},
        ],
        "risks": ["x"],
    }
    items = integration.extract_items(payload, scene)
    # 缺 expected 的条目被过滤
    assert len(items) == 1
    assert items[0]["title"] == "登录成功"
    assert items[0]["priority"] == "P0"


def test_extract_items_respects_nested_path() -> None:
    scene = SceneDefinition(
        key="tmp.nested",
        module="test",
        name="n",
        description="d",
        contract_version="1.0.0",
        input_schema={},
        output_schema={},
        mode=SceneMode.ASYNC,
        context_requirements=(),
        permissions=(),
        risk=RiskLevel.R1,
        adoption=AdoptionMode.PREVIEW_APPLY,
        output_mapping=OutputMapping(
            items_path="result.cases", field_map={"title": "title"}, required_fields=("title",)
        ),
    )
    items = integration.extract_items({"result": {"cases": [{"title": "A"}, {"other": 1}]}}, scene)
    assert items == [{"title": "A"}]


# ---------------------------------------------------------------------------
# 风险治理
# ---------------------------------------------------------------------------


def test_r2_r3_business_tools_are_rejected_until_approval_supported() -> None:
    class Tool:
        def __init__(self, risk: RiskLevel) -> None:
            self.name = f"tool-{risk.value}"
            self.scene_key = "testcase.generate"
            self.risk = risk

        async def invoke(self, **kwargs: Any) -> dict[str, Any]:
            return {}

    for risk in (RiskLevel.R2, RiskLevel.R3):
        with raises(InvalidConfiguration):
            integration.register_business_tool(Tool(risk))


def test_business_saver_registry_is_empty_for_production_scenes() -> None:
    """真实业务模块未实现时，生产场景不应有保存适配器。"""
    assert business_adapters.saver_for("testcase.generate") is None
    assert business_adapters.saver_for("api.test.execute") is None


# ---------------------------------------------------------------------------
# Scene 目录
# ---------------------------------------------------------------------------


def test_builtin_scenes_are_registered_with_real_contracts() -> None:
    keys = scenes.keys()
    assert {"testcase.generate", "api.test.execute"} <= keys
    testcase = scenes.get("testcase.generate")
    assert testcase.contract_version
    assert testcase.risk is RiskLevel.R1
    assert testcase.adoption is AdoptionMode.PREVIEW_APPLY
    assert testcase.business_object_type == "testcase"
    assert testcase.input_schema["type"] == "object"
    assert "test_cases" in testcase.output_schema["properties"]


def test_unknown_scene_is_rejected() -> None:
    with raises(InvalidConfiguration):
        scenes.get("not.registered")


# ---------------------------------------------------------------------------
# API 安全边界
# ---------------------------------------------------------------------------


@mark.asyncio
async def test_integration_endpoints_require_credentials(
    config: Settings, monkeypatch: MonkeyPatch
) -> None:
    async def isolated_audit(*args: object, **kwargs: object) -> None:
        return None

    monkeypatch.setattr(main, "independent_event", isolated_audit)
    app = main.create_app(config)
    async with client_for(app) as client:
        for path in (
            "/api/v1/ai/integration/scenes",
            "/api/v1/ai/integration/bindings/testcase.generate",
            "/api/v1/ai/integration/candidates/" + str(uuid4()),
        ):
            response = await client.get(path, params={"project_id": str(uuid4())})
            assert response.status_code == 401, path


@mark.asyncio
async def test_integration_scene_list_requires_scene_read(
    config: Settings, monkeypatch: MonkeyPatch
) -> None:
    async def isolated_audit(*args: object, **kwargs: object) -> None:
        return None

    from verix.modules.identity.authorization import Forbidden

    async def deny(self: object, token: str, permission: Permission) -> Any:
        raise Forbidden

    monkeypatch.setattr(main, "independent_event", isolated_audit)
    monkeypatch.setattr(main.Rbac, "require", deny)
    app = main.create_app(config)
    async with client_for(app) as client:
        response = await client.get(
            "/api/v1/ai/integration/scenes", headers={"Authorization": "Bearer test-only"}
        )
        assert response.status_code == 403


@mark.asyncio
async def test_scene_catalog_is_readable_with_permission(
    config: Settings, monkeypatch: MonkeyPatch
) -> None:
    async def isolated_audit(*args: object, **kwargs: object) -> None:
        return None

    principal = MagicMock()
    principal.id = uuid4()
    principal.access.super_admin = True

    async def allow(self: object, token: str, permission: Permission) -> Any:
        return principal

    monkeypatch.setattr(main, "independent_event", isolated_audit)
    monkeypatch.setattr(main.Rbac, "require", allow)
    app = main.create_app(config)
    async with client_for(app) as client:
        response = await client.get(
            "/api/v1/ai/integration/scenes", headers={"Authorization": "Bearer test-only"}
        )
        assert response.status_code == 200
        body = response.json()
        keys = {item["scene_key"] for item in body}
        assert {"testcase.generate", "api.test.execute"} <= keys
        # 不得暴露凭据或内部实现
        assert "api_key" not in response.text
