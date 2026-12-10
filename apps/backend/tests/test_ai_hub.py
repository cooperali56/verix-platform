"""AI Hub 单元与 API 契约测试（不依赖真实数据库与模型）。"""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from typing import Any, cast
from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from pytest import MonkeyPatch, mark, raises

from verix import main
from verix.core.config import Settings
from verix.modules.ai_hub import domain
from verix.modules.ai_hub.application import AssetService, CapabilityService, ResourceService
from verix.modules.ai_hub.contracts import (
    AssetMissing,
    DependencyUnresolved,
    ExecutionRequest,
    ExecutionResult,
    InvalidConfiguration,
    ResolvedExecution,
    ResourceConflict,
    RuntimeProvider,
    ScriptExecutionDenied,
)
from verix.modules.ai_hub.providers import PROVIDERS
from verix.modules.ai_hub.registry import get as get_native_tool
from verix.modules.ai_hub.registry import names as native_names
from verix.modules.identity.authorization import Forbidden
from verix.modules.identity.permissions import Permission


@asynccontextmanager
async def client_for(app: FastAPI) -> AsyncGenerator[AsyncClient]:
    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        yield client


# ---------------------------------------------------------------------------
# 领域规则
# ---------------------------------------------------------------------------


def test_asset_config_whitelist_rejects_unknown_keys() -> None:
    with raises(InvalidConfiguration):
        domain.validate_asset_config("agent", {"instructions": "x", "unknown": 1})


def test_agent_requires_instructions() -> None:
    with raises(InvalidConfiguration):
        domain.validate_asset_config("agent", {})
    assert domain.validate_asset_config("agent", {"instructions": "执行"}) == {
        "instructions": "执行"
    }


def test_unknown_asset_type_is_rejected() -> None:
    for value in ("", "unknown", "Agent"):
        with raises(InvalidConfiguration):
            domain.validate_asset_config(value, {})


def test_script_tool_cannot_be_created_or_executed() -> None:
    """不可信脚本：允许保存类型但拒绝创建执行配置，且运行期标记不可用。"""
    with raises(ScriptExecutionDenied):
        domain.validate_asset_config("tool", {"tool_type": "script"})


def test_http_tool_requires_url_and_method() -> None:
    with raises(InvalidConfiguration):
        domain.validate_asset_config("tool", {"tool_type": "http", "method": "GET"})
    with raises(InvalidConfiguration):
        domain.validate_asset_config("tool", {"tool_type": "http", "url": "http://127.0.0.1"})
    ok = domain.validate_asset_config(
        "tool",
        {
            "tool_type": "http",
            "url": "http://127.0.0.1/x",
            "method": "GET",
            "allow_private_network": True,
        },
    )
    assert ok["method"] == "GET"


def test_execution_type_is_restricted() -> None:
    for value in ("direct_llm", "agent", "tool", "workflow"):
        assert domain.validate_execution_type(value) == value
    with raises(InvalidConfiguration):
        domain.validate_execution_type("arbitrary")


def test_skill_import_path_validation_blocks_traversal() -> None:
    for unsafe in ("../secrets", "/etc/passwd", "a/b", "..", ".", ""):
        with raises(InvalidConfiguration):
            domain.safe_skill_path(unsafe)
    assert domain.safe_skill_path("cheatsheet.md") == "cheatsheet.md"
    with raises(InvalidConfiguration):
        domain.validate_asset_config(
            "skill", {"instructions": "x", "references": {"../secret.md": "bad"}}
        )


def test_resource_type_and_status_validation() -> None:
    for value in (
        "model_provider",
        "http_connection",
        "mcp_connection",
        "secret_reference",
        "execution_profile",
    ):
        assert domain.validate_resource_type(value) == value
    with raises(InvalidConfiguration):
        domain.validate_resource_type("arbitrary_type")

    for status in ("draft", "ready", "published", "deprecated", "archived"):
        assert domain.validate_asset_status(status) == status
    with raises(InvalidConfiguration):
        domain.validate_asset_status("deleted")


def test_http_url_rejects_ssrf_targets_by_default() -> None:
    """默认拒绝内网/回环/元数据地址与凭据内嵌 URL。"""
    for url in (
        "http://127.0.0.1:8080/x",
        "http://localhost/x",
        "http://169.254.169.254/latest/meta-data",
        "http://10.0.0.5/x",
        "http://192.168.1.1/x",
        "http://metadata.google.internal/x",
        "file:///etc/passwd",
        "http://user:pass@example.com/x",
    ):
        with raises(InvalidConfiguration):
            domain.validate_http_url(url)
    assert domain.validate_http_url("https://api.example.com/v1") == "https://api.example.com/v1"
    # 显式白名单可访问内网（用于受控内网 Tool）
    assert domain.validate_http_url("http://127.0.0.1/x", allow_private_network=True)


def test_mcp_connection_must_reference_registered_server() -> None:
    """MCP 连接禁止提交任意 command/args（等价任意宿主机命令执行）。"""
    from verix.modules.ai_hub import mcp_registry

    with raises(InvalidConfiguration):
        mcp_registry.resolve({"command": "/bin/sh", "args": ["-c", "id"]})
    with raises(InvalidConfiguration):
        mcp_registry.resolve({})
    with raises(InvalidConfiguration):
        mcp_registry.resolve({"server": "not-registered"})


def test_identifier_rejects_unsafe_names() -> None:
    with raises(InvalidConfiguration):
        domain.validate_identifier("../evil")
    assert domain.validate_identifier("case-design") == "case-design"


# ---------------------------------------------------------------------------
# Provider 契约
# ---------------------------------------------------------------------------


def test_provider_capabilities_are_declared() -> None:
    """Provider 必须显式声明支持的操作，不伪造未实现能力。"""
    agno_caps = PROVIDERS["agno"].capabilities()
    assert agno_caps.execute is True
    assert agno_caps.stream is True
    assert agno_caps.supports("agent")
    assert agno_caps.supports("tool")
    assert agno_caps.resume is False

    direct_caps = PROVIDERS["direct"].capabilities()
    assert direct_caps.execute is True and direct_caps.stream is True
    assert direct_caps.supports("direct_llm")
    assert direct_caps.supports("agent") is False


def test_providers_share_execution_contract() -> None:
    assert set(PROVIDERS) == {"agno", "direct"}
    for provider in PROVIDERS.values():
        assert isinstance(provider, RuntimeProvider)
        assert provider.name in {"agno", "direct"}


def _request(execution_type: str = "tool", asset: dict[str, Any] | None = None) -> ExecutionRequest:
    return ExecutionRequest(
        resolved=ResolvedExecution(
            execution_type=execution_type,
            capability_id=uuid4(),
            capability_version=1,
            asset=asset,
            asset_version=1,
        ),
        input={},
        project_id=uuid4(),
        actor_id=None,
    )


@mark.asyncio
async def test_script_execution_is_denied_at_runtime() -> None:
    result = await PROVIDERS["agno"].execute(
        _request("tool", {"tool_type": "script", "command": "rm -rf /"})
    )
    assert result.succeeded is False
    assert result.error_code == "script_execution_denied"


@mark.asyncio
async def test_native_tool_runs_through_controlled_registry() -> None:
    assert "add" in native_names()
    request = _request("tool", {"tool_type": "native", "name": "add"})
    request = ExecutionRequest(
        resolved=request.resolved,
        input={"a": 2, "b": 3},
        project_id=request.project_id,
        actor_id=None,
    )
    result = await PROVIDERS["agno"].execute(request)
    assert result.succeeded is True
    assert result.output == {"result": 5}


def test_unknown_native_tool_is_rejected() -> None:
    with raises(InvalidConfiguration):
        get_native_tool("shell")


def test_execution_result_success_semantics() -> None:
    assert ExecutionResult(output={}).succeeded is True
    assert ExecutionResult(output={}, error_code="x").succeeded is False


# ---------------------------------------------------------------------------
# API 安全边界
# ---------------------------------------------------------------------------


@mark.asyncio
async def test_ai_endpoints_require_credentials(config: Settings, monkeypatch: MonkeyPatch) -> None:
    async def isolated_audit(*args: object, **kwargs: object) -> None:
        return None

    monkeypatch.setattr(main, "independent_event", isolated_audit)
    app = main.create_app(config)
    async with client_for(app) as client:
        for path in (
            "/api/v1/ai/assets",
            "/api/v1/ai/capabilities",
            f"/api/v1/ai/capabilities/{uuid4()}/versions",
            "/api/v1/ai/resources",
            "/api/v1/ai/runs",
        ):
            response = await client.get(path, params={"project_id": str(uuid4())})
            assert response.status_code == 401, path
        test_resp = await client.post(
            f"/api/v1/ai/resources/{uuid4()}/test", params={"project_id": str(uuid4())}
        )
        assert test_resp.status_code == 401


@mark.asyncio
async def test_ai_writes_reject_plaintext_credentials(
    config: Settings, monkeypatch: MonkeyPatch
) -> None:
    """凭据必须以 api_key_env 引用；明文 api_key 在入口即被拒绝。"""

    async def isolated_audit(*args: object, **kwargs: object) -> None:
        return None

    @asynccontextmanager
    async def mutation(self: object, token: str, permission: Permission) -> AsyncGenerator[Any]:
        yield MagicMock(), uuid4()

    monkeypatch.setattr(main, "independent_event", isolated_audit)
    monkeypatch.setattr(main.Rbac, "mutation", mutation)
    app = main.create_app(config)
    async with client_for(app) as client:
        response = await client.post(
            "/api/v1/ai/resources",
            headers={"Authorization": "Bearer test-only"},
            json={
                "project_id": str(uuid4()),
                "type": "model_provider",
                "name": "leak",
                "config": {"model": "m", "base_url": "http://x", "api_key": "sk-secret"},
            },
        )
        # VERIX 统一错误契约：不向调用方泄漏内部细节，仅返回稳定错误码
        assert response.status_code == 422
        assert response.json()["code"] == "validation_error"


@mark.asyncio
async def test_ai_denies_unauthorized_permission(
    config: Settings, monkeypatch: MonkeyPatch
) -> None:
    async def isolated_audit(*args: object, **kwargs: object) -> None:
        return None

    async def deny(self: object, token: str, permission: Permission) -> None:
        raise Forbidden

    monkeypatch.setattr(main, "independent_event", isolated_audit)
    monkeypatch.setattr(main.Rbac, "require", deny)
    app = main.create_app(config)
    async with client_for(app) as client:
        response = await client.get(
            "/api/v1/ai/assets",
            headers={"Authorization": "Bearer test-only"},
            params={"project_id": str(uuid4())},
        )
        assert response.status_code == 403


@mark.asyncio
async def test_ai_submit_rejects_unknown_provider(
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
        response = await client.post(
            "/api/v1/ai/runs",
            headers={"Authorization": "Bearer test-only"},
            json={
                "project_id": str(uuid4()),
                "capability_id": str(uuid4()),
                "provider": "not-a-provider",
                "input": {},
            },
        )
        assert response.status_code == 422
        assert response.json()["code"] == "validation_error"


def test_ai_permission_catalog_covers_module_permissions() -> None:
    ai_permissions = {code for code in Permission if str(code).startswith("ai:")}
    assert len(ai_permissions) == 23
    assert Permission.AI_NETWORK_PRIVATE in ai_permissions
    assert Permission.AI_BUILDER_USE in ai_permissions
    assert Permission.AI_RUN_SUBMIT in ai_permissions
    assert cast(Any, Permission.AI_ASSET_WRITE) == "ai:asset:write"


# ---------------------------------------------------------------------------
# 项目隔离、重名冲突、删除保护与资源连通性测试
# ---------------------------------------------------------------------------


@mark.asyncio
async def test_asset_versions_enforces_project_isolation() -> None:
    db = AsyncMock()
    db.scalar = AsyncMock(return_value=None)
    service = AssetService(MagicMock())
    with raises(AssetMissing):
        await service.versions(db, uuid4(), project_id=uuid4())


@mark.asyncio
async def test_capability_create_and_publish_block_cross_project_asset() -> None:
    db = AsyncMock()
    db.scalar = AsyncMock(side_effect=[None, None])
    service = CapabilityService(MagicMock())
    with raises(InvalidConfiguration):
        await service.create(
            db,
            uuid4(),
            uuid4(),
            "cap-cross",
            None,
            "agent",
            {},
            {},
            uuid4(),
        )

    cap = MagicMock()
    cap.asset_id = uuid4()
    cap.execution_type = "agent"
    db_pub = AsyncMock()
    db_pub.scalar = AsyncMock(side_effect=[cap, None])
    with raises(DependencyUnresolved):
        await service.publish(
            db_pub,
            uuid4(),
            uuid4(),
            None,
            AssetService(MagicMock()),
            ResourceService(MagicMock()),
        )


@mark.asyncio
async def test_duplicate_names_raise_resource_conflict() -> None:
    existing_id = uuid4()

    db_asset = AsyncMock()
    db_asset.scalar = AsyncMock(return_value=existing_id)
    with raises(ResourceConflict):
        await AssetService(MagicMock()).create(
            db_asset, uuid4(), uuid4(), "agent", "dup", None, {"instructions": "ok"}
        )

    db_res = AsyncMock()
    db_res.scalar = AsyncMock(return_value=existing_id)
    with raises(ResourceConflict):
        await ResourceService(MagicMock()).create(
            db_res,
            uuid4(),
            uuid4(),
            "model_provider",
            "dup",
            None,
            {"model": "m", "base_url": "https://api.example.com", "api_key_env": "LLM_API_KEY"},
        )

    db_cap = AsyncMock()
    db_cap.scalar = AsyncMock(return_value=existing_id)
    with raises(ResourceConflict):
        await CapabilityService(MagicMock()).create(
            db_cap, uuid4(), uuid4(), "dup", None, "direct_llm", {}, {}, None
        )


@mark.asyncio
async def test_delete_blocks_when_referenced() -> None:
    entity = MagicMock()
    ref_id = uuid4()

    db_asset = AsyncMock()
    db_asset.scalar = AsyncMock(side_effect=[entity, ref_id])
    with raises(ResourceConflict):
        await AssetService(MagicMock()).delete(db_asset, uuid4(), uuid4())

    db_res = AsyncMock()
    db_res.scalar = AsyncMock(side_effect=[entity, ref_id])
    with raises(ResourceConflict):
        await ResourceService(MagicMock()).delete(db_res, uuid4(), uuid4())

    db_cap = AsyncMock()
    db_cap.scalar = AsyncMock(side_effect=[entity, ref_id])
    with raises(ResourceConflict):
        await CapabilityService(MagicMock()).delete(db_cap, uuid4(), uuid4())


@mark.asyncio
async def test_resource_patch_rejects_plaintext_api_key(
    config: Settings, monkeypatch: MonkeyPatch
) -> None:
    async def isolated_audit(*args: object, **kwargs: object) -> None:
        return None

    monkeypatch.setattr(main, "independent_event", isolated_audit)
    app = main.create_app(config)
    async with client_for(app) as client:
        response = await client.patch(
            f"/api/v1/ai/resources/{uuid4()}",
            params={"project_id": str(uuid4())},
            headers={"Authorization": "Bearer test-only"},
            json={"config": {"model": "m", "base_url": "https://x", "api_key": "sk-leak"}},
        )
        assert response.status_code == 422
        assert response.json()["code"] == "validation_error"


@mark.asyncio
async def test_resource_test_connection_handles_missing_env_and_unsupported_types(
    monkeypatch: MonkeyPatch,
) -> None:
    monkeypatch.delenv("MISSING_TEST_KEY", raising=False)
    service = ResourceService(MagicMock())

    model_row = MagicMock(
        id=uuid4(),
        business_number="RES-000001",
        project_id=uuid4(),
        owner_id=uuid4(),
        type="model_provider",
        name="m1",
        description=None,
        config={
            "model": "gpt-4o-mini",
            "base_url": "https://api.example.com/v1",
            "api_key_env": "MISSING_TEST_KEY",
        },
        enabled=True,
    )
    db1 = AsyncMock()
    db1.scalar = AsyncMock(return_value=model_row)
    res1 = await service.test_connection(db1, model_row.project_id, model_row.id)
    assert res1.ok is False
    assert "MISSING_TEST_KEY" in res1.detail

    secret_row = MagicMock(
        id=uuid4(),
        business_number="RES-000002",
        project_id=uuid4(),
        owner_id=uuid4(),
        type="secret_reference",
        name="s1",
        description=None,
        config={},
        enabled=True,
    )
    db2 = AsyncMock()
    db2.scalar = AsyncMock(return_value=secret_row)
    res2 = await service.test_connection(db2, secret_row.project_id, secret_row.id)
    assert res2.ok is False
    assert "暂不支持" in res2.detail
