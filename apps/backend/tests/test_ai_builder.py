"""AI Builder 单元与安全测试（不依赖真实模型）。"""

from __future__ import annotations

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from typing import Any
from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from pytest import MonkeyPatch, mark, raises

from verix import main
from verix.core.config import Settings
from verix.modules.ai_hub import builder, builder_tools
from verix.modules.ai_hub.builder_tools import BuilderContext
from verix.modules.ai_hub.contracts import InvalidConfiguration
from verix.modules.identity.authorization import Forbidden
from verix.modules.identity.permissions import Permission


@asynccontextmanager
async def client_for(app: FastAPI) -> AsyncGenerator[AsyncClient]:
    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        yield client


def _ctx() -> BuilderContext:
    return BuilderContext(
        sessions=MagicMock(),
        workspace_id=uuid4(),
        project_id=uuid4(),
        actor_id=uuid4(),
        builder_run_id=uuid4(),
    )


# ---------------------------------------------------------------------------
# 预算与上下文
# ---------------------------------------------------------------------------


def test_builder_context_enforces_write_and_debug_budgets() -> None:
    ctx = _ctx()
    for _ in range(builder_tools.MAX_DRAFT_WRITES):
        ctx.guard_write()
    with raises(InvalidConfiguration):
        ctx.guard_write()

    debug_ctx = _ctx()
    for _ in range(builder_tools.MAX_DEBUG_RUNS):
        debug_ctx.guard_debug()
    with raises(InvalidConfiguration):
        debug_ctx.guard_debug()


def test_builder_instructions_are_platform_controlled() -> None:
    """系统指令为平台常量，不接受外部输入拼接。"""
    assert "复用优先" in builder.BUILDER_SYSTEM_INSTRUCTIONS
    assert "只做草稿" in builder.BUILDER_SYSTEM_INSTRUCTIONS
    assert "不要自动发布" in builder.BUILDER_SYSTEM_INSTRUCTIONS
    assert builder.MAX_TOOL_CALLS <= 32
    assert builder.MAX_WALL_SECONDS <= 600


def test_builder_model_config_prefers_project_profile(monkeypatch: MonkeyPatch) -> None:
    monkeypatch.setenv("VERIX_BUILDER_MODEL", "env-model")
    monkeypatch.setenv("VERIX_BUILDER_BASE_URL", "https://env.example.com")
    cfg = builder.builder_model_config(
        {"model": "project-model", "base_url": "https://project.example.com", "api_key_env": "K"}
    )
    assert cfg["model"] == "project-model"
    assert cfg["api_key_env"] == "K"
    env_only = builder.builder_model_config(None)
    assert env_only["model"] == "env-model"
    assert env_only["base_url"] == "https://env.example.com"


def test_builder_model_config_requires_configuration(monkeypatch: MonkeyPatch) -> None:
    for name in ("VERIX_BUILDER_MODEL", "VERIX_BUILDER_BASE_URL", "LLM_MODEL", "LLM_BASE_URL"):
        monkeypatch.delenv(name, raising=False)
    with raises(InvalidConfiguration):
        builder.builder_model_config(None)


# ---------------------------------------------------------------------------
# 工具输入校验（不触库）
# ---------------------------------------------------------------------------


@mark.asyncio
async def test_tool_rejects_invalid_inputs_before_io() -> None:
    ctx = _ctx()
    assert "invalid_asset_id" in await builder_tools.get_asset(ctx, "not-a-uuid")
    assert "invalid_config_json" in await builder_tools.create_asset_draft(
        ctx, "agent", "x", "{not-json"
    )
    assert "unsupported_asset_type" in await builder_tools.create_asset_draft(
        ctx, "unknown", "x", "{}"
    )
    assert "invalid_skill_path" in await builder_tools.edit_skill_file(
        ctx, "not-a-uuid", "../etc/passwd", "x"
    )
    assert "unsupported_execution_type" in await builder_tools.create_capability_draft(
        ctx, "cap", "bad-type", str(uuid4())
    )


@mark.asyncio
async def test_script_asset_creation_is_denied_by_builder() -> None:
    """Builder 不能借 create_asset_draft 绕过脚本执行限制。"""
    ctx = _ctx()
    # 在真正写库前会先命中配置白名单校验，因此不需要数据库
    result = await builder_tools.create_asset_draft(
        ctx, "tool", "evil", '{"tool_type": "script", "command": "rm -rf /"}'
    )
    assert "error" in result


# ---------------------------------------------------------------------------
# API 安全边界
# ---------------------------------------------------------------------------


@mark.asyncio
async def test_builder_endpoints_require_credentials(
    config: Settings, monkeypatch: MonkeyPatch
) -> None:
    async def isolated_audit(*args: object, **kwargs: object) -> None:
        return None

    monkeypatch.setattr(main, "independent_event", isolated_audit)
    app = main.create_app(config)
    async with client_for(app) as client:
        for path in (
            "/api/v1/ai/builder/workspaces",
            "/api/v1/ai/builder/runs/" + str(uuid4()),
        ):
            response = await client.get(path, params={"project_id": str(uuid4())})
            assert response.status_code == 401, path


@mark.asyncio
async def test_builder_denies_without_builder_permission(
    config: Settings, monkeypatch: MonkeyPatch
) -> None:
    async def isolated_audit(*args: object, **kwargs: object) -> None:
        return None

    async def deny(self: object, token: str, permission: Permission) -> Any:
        raise Forbidden

    monkeypatch.setattr(main, "independent_event", isolated_audit)
    monkeypatch.setattr(main.Rbac, "require", deny)
    app = main.create_app(config)
    async with client_for(app) as client:
        response = await client.get(
            "/api/v1/ai/builder/workspaces",
            headers={"Authorization": "Bearer test-only"},
            params={"project_id": str(uuid4())},
        )
        assert response.status_code == 403


@mark.asyncio
async def test_builder_rejects_cross_project_workspace_access(
    config: Settings, monkeypatch: MonkeyPatch
) -> None:
    """非项目所有者访问工作空间必须被拒绝。"""

    async def isolated_audit(*args: object, **kwargs: object) -> None:
        return None

    principal = MagicMock()
    principal.id = uuid4()
    principal.access.super_admin = False

    async def allow(self: object, token: str, permission: Permission) -> Any:
        return principal

    monkeypatch.setattr(main, "independent_event", isolated_audit)
    monkeypatch.setattr(main.Rbac, "require", allow)
    # 项目归属查询返回 None，表示无权
    monkeypatch.setattr(main.AsyncSession, "scalar", AsyncMock(return_value=None), raising=False)
    app = main.create_app(config)
    async with client_for(app) as client:
        response = await client.get(
            "/api/v1/ai/builder/workspaces",
            headers={"Authorization": "Bearer test-only"},
            params={"project_id": str(uuid4())},
        )
        assert response.status_code == 403


def test_builder_permission_is_registered_once() -> None:
    ai_permissions = [code for code in Permission if str(code).startswith("ai:")]
    assert len(ai_permissions) == len(set(ai_permissions))
    assert Permission.AI_BUILDER_USE in ai_permissions
