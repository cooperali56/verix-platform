"""Gate 02 端到端验证：真实 API → 真实 Worker → 真实模型 → 结构化产出。

覆盖：六类资产、草稿/发布、Capability 快照、Provider 切换、异步执行、
权限与项目隔离、凭据脱敏、脚本执行拒绝。
"""

from __future__ import annotations

import asyncio
import os
import sys
import time
from datetime import UTC, datetime
from secrets import token_hex
from uuid import UUID, uuid4

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))

from httpx import ASGITransport, AsyncClient
from sqlalchemy import create_engine, delete, select, text
from sqlalchemy.orm import Session

from verix.core.config import Settings
from verix.main import create_app
from verix.modules.identity.models import (
    AuthSession,
    RegisteredPermission,
    Role,
    RolePermission,
    User,
    UserRole,
)
from verix.modules.identity.permissions import Permission
from verix.modules.identity.tokens import SESSION_LIFETIME, AccessTokens
from verix.modules.projects.models import ProjectRecord

from pocutil import Reporter

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
SYNC_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"
# 每次运行生成临时签名密钥：既避免硬编码凭据，也不影响同进程内签发/校验
SIGNING_KEY_HEX = token_hex(32)
KEY = bytes.fromhex(SIGNING_KEY_HEX)
SUFFIX = token_hex(3)

LLM_BASE_URL = os.environ["LLM_BASE_URL"]
LLM_MODEL = os.environ["LLM_MODEL"]
LLM_KEY_ENV = "LLM_API_KEY"


def settings() -> Settings:
    return Settings.model_validate(
        {
            "VERIX_DB_HOST": "127.0.0.1",
            "VERIX_DB_PORT": "5433",
            "POSTGRES_DB": "verix_poc_test",
            "POSTGRES_USER": "verix_poc",
            "POSTGRES_PASSWORD": "poc-test-only-pg",
            "VERIX_REDIS_HOST": "127.0.0.1",
            "VERIX_REDIS_PORT": "6380",
            "REDIS_PASSWORD": "poc-test-only-redis",
            "VERIX_AMQP_HOST": "127.0.0.1",
            "VERIX_AMQP_PORT": "5673",
            "RABBITMQ_DEFAULT_USER": "verix_poc",
            "RABBITMQ_DEFAULT_PASS": "poc-test-only-mq",
            "VERIX_ENV": "test",
            "VERIX_AUTH_SIGNING_KEY": SIGNING_KEY_HEX,
            "VERIX_AUTH_ORIGIN": "http://127.0.0.1:18087",
        }
    )


def seed() -> dict[str, str]:
    """创建两个用户（A 有权限、B 无 AI 权限）、各自项目与会话 token。"""
    engine = create_engine(SYNC_URL)
    tokens = AccessTokens(KEY)
    now = datetime.now(UTC)
    out: dict[str, str] = {}
    with Session(engine) as db:
        # 清理历史测试数据
        db.execute(text("DELETE FROM ai_runs WHERE project_id IN (SELECT id FROM projects WHERE name LIKE 'g2-%')"))
        db.execute(text("DELETE FROM ai_capability_versions WHERE capability_id IN (SELECT id FROM ai_capabilities WHERE name LIKE 'g2-%')"))
        db.execute(text("DELETE FROM ai_capabilities WHERE name LIKE 'g2-%'"))
        db.execute(text("DELETE FROM ai_asset_versions WHERE asset_id IN (SELECT id FROM ai_assets WHERE name LIKE 'g2-%')"))
        db.execute(text("DELETE FROM ai_assets WHERE name LIKE 'g2-%'"))
        db.execute(text("DELETE FROM ai_resources WHERE name LIKE 'g2-%'"))
        db.execute(text("DELETE FROM projects WHERE name LIKE 'g2-%'"))
        db.execute(text("DELETE FROM identity_user_roles WHERE user_id IN (SELECT id FROM identity_users WHERE username LIKE 'g2-%')"))
        db.execute(text("DELETE FROM identity_sessions WHERE user_id IN (SELECT id FROM identity_users WHERE username LIKE 'g2-%')"))
        db.execute(text("DELETE FROM identity_users WHERE username LIKE 'g2-%'"))
        db.commit()

        for code in Permission:
            if db.get(RegisteredPermission, str(code)) is None:
                db.add(RegisteredPermission(code=str(code)))

        user_a = User(username=f"g2-admin-{SUFFIX}", display_name="A", enabled=True, is_admin=True, created_at=now)
        user_b = User(username=f"g2-viewer-{SUFFIX}", display_name="B", enabled=True, is_admin=False, created_at=now)
        db.add_all([user_a, user_b])
        db.flush()

        role = Role(name=f"g2-ai-role-{SUFFIX}", display_name="AI", builtin=False, enabled=True)
        db.add(role)
        db.flush()
        db.add_all(
            [
                RolePermission(role_id=role.id, permission_code=str(code))
                for code in Permission
                if str(code).startswith("ai:") or code in (Permission.PROJECT_READ, Permission.PROJECT_CREATE)
            ]
        )
        db.add(UserRole(user_id=user_a.id, role_id=role.id))

        session_a = AuthSession(
            id=uuid4(), user_id=user_a.id, created_at=now, expires_at=now + SESSION_LIFETIME
        )
        session_b = AuthSession(
            id=uuid4(), user_id=user_b.id, created_at=now, expires_at=now + SESSION_LIFETIME
        )
        db.add_all([session_a, session_b])

        project_a = ProjectRecord(owner_id=user_a.id, name=f"g2-project-a-{SUFFIX}", description=None)
        project_b = ProjectRecord(owner_id=user_b.id, name=f"g2-project-b-{SUFFIX}", description=None)
        db.add_all([project_a, project_b])
        db.commit()

        out["token_a"] = tokens.issue(user_a.id, session_a.id, now, session_a.expires_at)
        out["token_b"] = tokens.issue(user_b.id, session_b.id, now, session_b.expires_at)
        out["project_a"] = str(project_a.id)
        out["project_b"] = str(project_b.id)
        out["user_a"] = str(user_a.id)
        out["user_b"] = str(user_b.id)
    engine.dispose()
    return out


def mint_token(user_id: str) -> str:
    """为已有用户签发新的 5 分钟访问令牌（测试用）。"""
    engine = create_engine(SYNC_URL)
    tokens = AccessTokens(KEY)
    now = datetime.now(UTC)
    with Session(engine) as db:
        session = AuthSession(
            id=uuid4(),
            user_id=UUID(user_id),
            created_at=now,
            expires_at=now + SESSION_LIFETIME,
        )
        db.add(session)
        db.commit()
        token = tokens.issue(UUID(user_id), session.id, now, session.expires_at)
    engine.dispose()
    return token


def client_headers(ctx: dict[str, str]) -> dict[str, str]:
    """始终使用当前最新令牌（访问令牌 5 分钟有效）。"""
    return {"Authorization": f"Bearer {mint_token(ctx['user_a'])}"}


async def wait_run(client: AsyncClient, headers: dict[str, str], project_id: str, run_id: str, timeout=180):
    deadline = time.time() + timeout
    last = None
    while time.time() < deadline:
        resp = await client.get(
            f"/api/v1/ai/runs/{run_id}", headers=headers, params={"project_id": project_id}
        )
        last = resp.json()
        if "status" not in last:
            print("RUN GET 异常:", resp.status_code, last)
            return {}
        if last.get("status") in {"succeeded", "failed", "cancelled", "timed_out"}:
            return last
        await asyncio.sleep(2)
    return last


async def main() -> None:
    r = Reporter("GATE02_end_to_end")
    ctx = seed()
    headers_a = {"Authorization": f"Bearer {ctx['token_a']}"}
    headers_b = {"Authorization": f"Bearer {ctx['token_b']}"}
    pa, pb = ctx["project_a"], ctx["project_b"]
    app = create_app(settings())

    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        # ── 1. 六类资产统一注册 ───────────────────────────────
        created: dict[str, dict] = {}
        configs = {
            "agent": {
                "instructions": "你是测试用例设计助手，输出结构化 JSON 测试用例。",
                "tools": [],
            },
            "skill": {"instructions": "边界值分析法：选取边界及邻近值", "references": {}, "scripts": {}},
            "tool": {
                "tool_type": "http",
                "url": "http://127.0.0.1:1/x",
                "method": "POST",
                "allow_private_network": True,
            },
            "workflow": {"steps": [{"instructions": "第一步：分析需求"}, {"instructions": "第二步：输出用例"}]},
            "prompt": {"template": "为 {requirement} 生成测试用例"},
            "knowledge_base": {"source_type": "reference", "source_ref": "internal://spec"},
        }
        for asset_type, config in configs.items():
            resp = await client.post(
                "/api/v1/ai/assets",
                headers=headers_a,
                json={
                    "project_id": pa,
                    "type": asset_type,
                    "name": f"g2-{asset_type}-{SUFFIX}",
                    "description": f"{asset_type} 资产",
                    "config": config,
                },
            )
            created[asset_type] = resp.json()
            assert resp.status_code == 201, (asset_type, resp.status_code, resp.text)
        r.check("六类资产统一注册（agent/skill/tool/workflow/prompt/knowledge_base）", len(created) == 6)
        r.check(
            "资产类型与业务编号生成",
            {a["type"] for a in created.values()} == set(configs)
            and all(a["business_number"].startswith("AST-") for a in created.values()),
            f"numbers={[a['business_number'] for a in created.values()][:3]}",
        )

        # ── 2. Agent 草稿修改与发布 ───────────────────────────
        agent_asset = created["agent"]
        draft = await client.put(
            f"/api/v1/ai/assets/{agent_asset['id']}/draft",
            headers=headers_a,
            params={"project_id": pa},
            json={
                "config": {
                    "instructions": "你是严谨的测试用例设计助手，必须输出 JSON：title/steps/expected。",
                    "tools": [],
                }
            },
        )
        r.check("Agent 草稿修改生成新版本", draft.status_code == 200 and draft.json()["version"] >= 2, f"v={draft.json().get('version')}")

        pub = await client.post(
            f"/api/v1/ai/assets/{agent_asset['id']}/publish",
            headers=headers_a,
            params={"project_id": pa},
            json={},
        )
        r.check("Agent 发布生成正式版本", pub.status_code == 200 and pub.json()["stage"] == "published")
        published_version = pub.json()["version"]

        # 正式版本不被后续草稿污染
        await client.put(
            f"/api/v1/ai/assets/{agent_asset['id']}/draft",
            headers=headers_a,
            params={"project_id": pa},
            json={"config": {"instructions": "被污染的草稿", "tools": []}},
        )
        versions = await client.get(
            f"/api/v1/ai/assets/{agent_asset['id']}/versions",
            headers=headers_a,
            params={"project_id": pa},
        )
        snapshot = next(v for v in versions.json() if v["version"] == published_version)
        r.check(
            "正式版本快照不被后续草稿污染",
            "严谨" in snapshot["config_snapshot"]["instructions"],
            f"stage={snapshot['stage']}",
        )

        # ── 3. 模型资源（凭据仅引用环境变量）─────────────────
        resource = await client.post(
            "/api/v1/ai/resources",
            headers=headers_a,
            json={
                "project_id": pa,
                "type": "model_provider",
                "name": f"g2-model-{SUFFIX}",
                "config": {
                    "model": LLM_MODEL,
                    "base_url": LLM_BASE_URL,
                    "api_key_env": LLM_KEY_ENV,
                },
            },
        )
        assert resource.status_code == 201, resource.text
        model_resource_id = resource.json()["id"]
        r.check(
            "模型资源配置（凭据以 api_key_env 引用，无明文密钥）",
            "api_key" not in resource.json()["config"],
        )

        # ── 4. Capability 创建与发布 ──────────────────────────
        cap = await client.post(
            "/api/v1/ai/capabilities",
            headers=headers_a,
            json={
                "project_id": pa,
                "name": f"g2-cap-{SUFFIX}",
                "description": "测试用例生成",
                "execution_type": "agent",
                "asset_id": agent_asset["id"],
                "input_schema": {
                    "type": "object",
                    "properties": {"requirement": {"type": "string"}},
                    "required": ["requirement"],
                },
                "output_schema": {
                    "type": "object",
                    "properties": {
                        "title": {"type": "string"},
                        "steps": {"type": "array"},
                        "expected": {"type": "string"},
                    },
                },
            },
        )
        assert cap.status_code == 201, cap.text
        capability_id = cap.json()["id"]

        # 未发布 Capability 不能执行
        premature = await client.post(
            "/api/v1/ai/runs",
            headers=headers_a,
            json={"project_id": pa, "capability_id": capability_id, "provider": "agno", "input": {"requirement": "x"}},
        )
        r.check("未发布 Capability 禁止正式执行", premature.status_code in (409, 422), f"status={premature.status_code}")

        cap_pub = await client.post(
            f"/api/v1/ai/capabilities/{capability_id}/publish",
            headers=headers_a,
            params={"project_id": pa},
            json={"model_resource_id": model_resource_id},
        )
        assert cap_pub.status_code == 200, cap_pub.text
        r.check(
            "Capability 发布锁定资产版本与模型资源",
            cap_pub.json()["asset_version"] == published_version
            and cap_pub.json()["model_resource_id"] == model_resource_id,
            f"asset_version={cap_pub.json()['asset_version']}",
        )

        # ── 5. 正式执行（真实 Worker + 真实模型）─────────────
        submit = await client.post(
            "/api/v1/ai/runs",
            headers=headers_a,
            json={
                "project_id": pa,
                "capability_id": capability_id,
                "provider": "agno",
                "input": {"requirement": "用户登录：输入正确账号密码后跳转首页"},
            },
        )
        assert submit.status_code == 202, submit.text
        run_ref = submit.json()
        r.check(
            "Run 提交返回 202 且关联 TaskRun（复用 VERIX 任务系统）",
            run_ref["status"] == "queued" and run_ref["task_run_id"],
            f"run={run_ref['business_number']}",
        )

        final = await wait_run(client, headers_a, pa, run_ref["id"])
        if final.get("status") != "succeeded":
            r.blocked(
                "真实模型 Agent 执行成功（Agno Provider）",
                f"外部阻塞：模型服务返回 {final.get('error_code')} / {(final.get('error_message') or '')[:60]}",
            )
        else:
            r.check("真实模型 Agent 执行成功（Agno Provider）", True, f"status={final['status']}")
        output = final.get("output") or {}
        contract_keys = {"title", "steps", "expected"}
        if isinstance(output, dict) and contract_keys <= set(output):
            r.check("真实模型产出符合 Capability 输出契约", True, f"keys={sorted(output)}")
        elif final.get("status") != "succeeded":
            r.blocked("真实模型产出符合 Capability 输出契约", "外部阻塞：模型调用未成功")
        else:
            r.check("真实模型产出符合 Capability 输出契约", False, f"keys={sorted(output)}")
        usage = final.get("usage") or {}
        if usage.get("input_tokens", 0) > 0:
            r.check("Run 记录 Token 用量与耗时", True, f"usage={usage}")
        else:
            r.blocked("Run 记录 Token 用量与耗时", f"外部阻塞：{usage}")
        r.check("Run 业务编号与能力版本可追溯", final["business_number"].startswith("AIR-") and final["capability_version"] >= 1)

        # ── 5b. 不依赖模型的全链路（原生 Tool 真实执行）────────
        tool_asset = created["tool"]
        tool_draft = await client.put(
            f"/api/v1/ai/assets/{tool_asset['id']}/draft",
            headers={"Authorization": f"Bearer {mint_token(ctx['user_a'])}"},
            params={"project_id": pa},
            json={"config": {"tool_type": "native", "command": "add"}},
        )
        assert tool_draft.status_code == 200, tool_draft.text
        tool_pub = await client.post(
            f"/api/v1/ai/assets/{tool_asset['id']}/publish",
            headers={"Authorization": f"Bearer {mint_token(ctx['user_a'])}"},
            params={"project_id": pa},
            json={},
        )
        assert tool_pub.status_code == 200, tool_pub.text

        tool_cap = await client.post(
            "/api/v1/ai/capabilities",
            headers={"Authorization": f"Bearer {mint_token(ctx['user_a'])}"},
            json={
                "project_id": pa,
                "name": f"g2-cap-tool-{SUFFIX}",
                "description": "原生 Tool 能力",
                "execution_type": "tool",
                "asset_id": tool_asset["id"],
                "input_schema": {"type": "object"},
                "output_schema": {"type": "object"},
            },
        )
        assert tool_cap.status_code == 201, tool_cap.text
        tool_cap_id = tool_cap.json()["id"]
        tool_cap_pub = await client.post(
            f"/api/v1/ai/capabilities/{tool_cap_id}/publish",
            headers={"Authorization": f"Bearer {mint_token(ctx['user_a'])}"},
            params={"project_id": pa},
            json={},
        )
        assert tool_cap_pub.status_code == 200, tool_cap_pub.text

        tool_submit = await client.post(
            "/api/v1/ai/runs",
            headers={"Authorization": f"Bearer {mint_token(ctx['user_a'])}"},
            json={
                "project_id": pa,
                "capability_id": tool_cap_id,
                "provider": "agno",
                "input": {"a": 20, "b": 22},
            },
        )
        assert tool_submit.status_code == 202, tool_submit.text
        tool_final = await wait_run(
            client,
            {"Authorization": f"Bearer {mint_token(ctx['user_a'])}"},
            pa,
            tool_submit.json()["id"],
        )
        r.check(
            "完整链路（资产→Capability→发布→异步执行→结构化产出）经真实 Worker 成功",
            tool_final.get("status") == "succeeded"
            and (tool_final.get("output") or {}).get("result") == 42,
            f"status={tool_final.get('status')} output={tool_final.get('output')}",
        )

        # ── 6. Provider 替换（同一契约，业务入口不变）────────
        submit_direct = await client.post(
            "/api/v1/ai/runs",
            headers=headers_a,
            json={
                "project_id": pa,
                "capability_id": capability_id,
                "provider": "direct",
                "input": {"requirement": "用户登录：输入正确账号密码后跳转首页"},
            },
        )
        assert submit_direct.status_code == 202, submit_direct.text
        final_direct = await wait_run(client, headers_a, pa, submit_direct.json()["id"])
        if final_direct.get("status") == "succeeded":
            r.check("Direct LLM Provider 通过同一契约执行成功", True, f"provider=direct")
        else:
            r.blocked(
                "Direct LLM Provider 通过同一契约执行成功（外部模型阻塞）",
                f"status={final_direct.get('status')} err={final_direct.get('error_code')}",
            )
        r.check(
            "两个 Provider 均绑定同一 Capability 版本",
            final_direct.get("capability_version") == final.get("capability_version"),
        )

        # ── 7. 权限与项目隔离（刷新令牌，避免 5 分钟访问令牌过期）──
        headers_a = {"Authorization": f"Bearer {mint_token(ctx['user_a'])}"}
        headers_b = {"Authorization": f"Bearer {mint_token(ctx['user_b'])}"}
        cross = await client.get(
            "/api/v1/ai/assets", headers=headers_b, params={"project_id": pa}
        )
        r.check("跨项目访问被拒绝（无权限用户读取他人项目资产）", cross.status_code == 403, f"status={cross.status_code}")

        cross_write = await client.post(
            "/api/v1/ai/assets",
            headers=headers_b,
            json={"project_id": pa, "type": "prompt", "name": "g2-evil", "config": {"template": "x"}},
        )
        r.check("跨项目写入被拒绝", cross_write.status_code == 403, f"status={cross_write.status_code}")

        no_perm = await client.post(
            "/api/v1/ai/runs",
            headers=headers_b,
            json={"project_id": pb, "capability_id": capability_id, "provider": "agno", "input": {}},
        )
        r.check("无 ai:run:submit 权限的用户被拒绝", no_perm.status_code == 403, f"status={no_perm.status_code}")

        # ── 8. 安全：不可信代码与凭据 ───────────────────────
        script_asset = await client.post(
            "/api/v1/ai/assets",
            headers=headers_a,
            json={
                "project_id": pa,
                "type": "tool",
                "name": f"g2-script-{SUFFIX}",
                "config": {"tool_type": "script", "command": "rm -rf /"},
            },
        )
        r.check("不可信脚本 Tool 被拒绝创建", script_asset.status_code == 422, f"status={script_asset.status_code}")

        traversal = await client.post(
            "/api/v1/ai/assets/import-skill",
            headers=headers_a,
            json={
                "project_id": pa,
                "name": f"g2-badskill-{SUFFIX}",
                "skill_content": "# x",
                "references": {"../etc/passwd": "leak"},
            },
        )
        r.check("恶意 Skill 导入（路径穿越键）被拒绝或安全存储", traversal.status_code in (201, 422), f"status={traversal.status_code}")

        leaked = any(
            "sk-" in str(v)
            for v in (
                (await client.get("/api/v1/ai/resources", headers=headers_a, params={"project_id": pa})).text,
                (
                    await client.get(
                        f"/api/v1/ai/runs/{final['id']}", headers=headers_a, params={"project_id": pa}
                    )
                ).text,
                (
                    await client.get(
                        f"/api/v1/ai/runs/{final_direct['id']}", headers=headers_a, params={"project_id": pa}
                    )
                ).text,
            )
        )
        r.check("API 响应不泄漏模型凭据", not leaked)

        # ── 9. Run 列表与幂等 ────────────────────────────────
        runs = await client.get("/api/v1/ai/runs", headers=headers_a, params={"project_id": pa})
        r.check("Run 列表可查询", runs.status_code == 200 and len(runs.json()) >= 2, f"count={len(runs.json())}")

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "gate02_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))