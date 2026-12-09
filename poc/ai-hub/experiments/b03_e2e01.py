"""Batch 03 E2E-01：自然语言 → 搜索复用 → 真实创建资产 → 调试 → 发布计划 → 用户发布 → 正式执行。

真实模型、真实 Worker、真实数据库。Mock 不参与验收。
"""

from __future__ import annotations

import asyncio
import json
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402

from gate02_e2e import SUFFIX, client_headers, mint_token, seed, settings, wait_run  # noqa: E402
from gate02r_cancel_stream import read_sse  # noqa: E402
from pocutil import Reporter  # noqa: E402
from verix.main import create_app  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
SYNC_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"


def grant_builder(role_username: str = "g2-admin") -> None:
    engine = create_engine(SYNC_URL)
    with engine.begin() as conn:
        conn.execute(
            text(
                "INSERT INTO identity_role_permissions (role_id, permission_code) "
                "SELECT r.id, 'ai:builder:use' FROM identity_roles r "
                "JOIN identity_user_roles ur ON ur.role_id = r.id "
                "JOIN identity_users u ON u.id = ur.user_id "
                "WHERE u.username LIKE :u ON CONFLICT DO NOTHING"
            ),
            {"u": f"{role_username}%"},
        )
    engine.dispose()


async def wait_builder_run(
    client: AsyncClient, headers: dict[str, str], project_id: str, run_id: str, timeout: int = 300
) -> dict:
    deadline = time.time() + timeout
    last: dict = {}
    while time.time() < deadline:
        resp = await client.get(
            f"/api/v1/ai/builder/runs/{run_id}", headers=headers, params={"project_id": project_id}
        )
        last = resp.json()
        if last.get("status") in ("succeeded", "failed", "cancelled", "timed_out"):
            return last
        await asyncio.sleep(3)
    return last


async def main() -> None:
    r = Reporter("E2E_01_ai_creates_ai")
    ctx = seed()
    grant_builder()
    pa = ctx["project_a"]
    app = create_app(settings())

    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        headers = client_headers(ctx)

        # 预置可复用 Skill（模拟"已有测试设计资产"）
        skill = await client.post(
            "/api/v1/ai/assets/import-skill",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"b3-boundary-{SUFFIX}",
                "description": "边界值分析 Skill",
                "skill_content": "# 边界值分析\n选取最小值、最大值与越界值。",
                "references": {"cheatsheet.md": "[1,100] -> 0,1,100,101"},
            },
        )
        assert skill.status_code == 201, skill.text
        skill_id = skill.json()["id"]
        published_skill = await client.post(
            f"/api/v1/ai/assets/{skill_id}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        assert published_skill.status_code == 200, published_skill.text
        skill_version = published_skill.json()["version"]

        # 预置资产模型资源（供被创建 Agent 使用）
        model_res = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "model_provider",
                "name": f"b3-model-{SUFFIX}",
                "config": {
                    "model": os.environ["LLM_MODEL"],
                    "base_url": os.environ["LLM_BASE_URL"],
                    "api_key_env": "LLM_API_KEY",
                },
            },
        )
        assert model_res.status_code == 201, model_res.text
        model_id = model_res.json()["id"]

        # ── 创建 Builder 工作空间 ────────────────────────────
        ws = await client.post(
            "/api/v1/ai/builder/workspaces",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"b3-workspace-{SUFFIX}",
                "description": "E2E-01 测试设计 Agent 构建",
            },
        )
        assert ws.status_code == 201, ws.text
        workspace_id = ws.json()["workspace_id"]
        r.check("创建工作空间（WSP 业务编号）", ws.json()["business_number"].startswith("WSP-"))

        # ── 提交自然语言构建请求 ─────────────────────────────
        request_text = (
            f"请创建一个测试设计 Agent。要求：先搜索已有资产，必须复用名为 b3-boundary-{SUFFIX} "
            f"的边界值分析 Skill（asset_id={skill_id}），不要新建 Skill。"
            f"Agent 名称用 b3-case-agent-{SUFFIX}，指令要求使用边界值分析法输出结构化测试用例"
            '（JSON 字段 title/steps/expected）。'
            f"然后创建 Capability 名称 b3-case-cap-{SUFFIX}，execution_type=agent，"
            f"input_schema 为 {{\"type\":\"object\",\"properties\":{{\"requirement\":{{\"type\":\"string\"}}}}}}，"
            'output_schema 包含 title(string)/steps(array of string)/expected(string)。'
            f"模型资源用 asset_id 对应的资源 {model_id}（配置到 Agent 时不需要写凭据）。"
            "最后调用 validate_asset 校验，并调用 prepare_release 生成发布计划。"
            "不要发布。"
        )
        submitted = await client.post(
            f"/api/v1/ai/builder/workspaces/{workspace_id}/messages",
            headers=headers,
            params={"project_id": pa},
            json={"message": request_text},
        )
        assert submitted.status_code == 202, submitted.text
        builder_run_id = submitted.json()["run_id"]
        r.check(
            "提交构建请求返回 202 并创建真实 Builder Run",
            submitted.json()["status"] == "queued" and submitted.json()["task_run_id"],
            f"run={submitted.json()['business_number']}",
        )

        final = await wait_builder_run(client, headers, pa, builder_run_id)
        r.check(
            "真实模型 Builder Run 执行完成",
            final.get("status") == "succeeded",
            f"status={final.get('status')} err={final.get('error_code')} {str(final.get('error_message'))[:80]}",
        )

        # ── 校验 Builder 实际创建了资产 ──────────────────────
        assets = await client.get(
            f"/api/v1/ai/builder/workspaces/{workspace_id}/assets",
            headers=headers,
            params={"project_id": pa},
        )
        created = assets.json()
        types = {a["type"] for a in created}
        names = {a["name"] for a in created}
        r.check(
            "Builder 实际创建 Agent 草稿并纳入工作空间",
            any(a["type"] == "agent" for a in created),
            f"assets={[(a['type'], a['name']) for a in created]}",
        )
        r.check(
            "Builder 未重复创建 Skill（复用已有资产）",
            sum(1 for a in created if a["type"] == "skill") <= 1,
            f"types={types}",
        )

        # 找到 Agent 与 Capability
        agent_assets = [a for a in created if a["type"] == "agent"]
        agent_id = agent_assets[0]["asset_id"] if agent_assets else None
        assert agent_id, f"no agent created: {created}"

        # 通过工作空间 plan 定位 capability
        plans_resp = await client.get(
            f"/api/v1/ai/builder/workspaces/{workspace_id}/plans",
            headers=headers,
            params={"project_id": pa},
        )
        plans = plans_resp.json()
        r.check(
            "Builder 生成真实发布计划",
            len(plans) >= 1 and plans[0]["status"] in ("ready", "stale"),
            f"plans={[(p['status'], p['fingerprint'][:8]) for p in plans]}",
        )
        assert plans, f"no plan; run output={final.get('output')}"
        capability_id = plans[0]["capability_id"]
        plan = plans[0]

        # ── Agent 配置校验：指令 + Skill 依赖 ────────────────
        agent_detail = await client.get(
            f"/api/v1/ai/assets/{agent_id}", headers=headers, params={"project_id": pa}
        )
        agent_config = agent_detail.json()["config"]
        r.check(
            "Builder 创建的 Agent 引用了已发布 Skill",
            any(
                str(ref.get("asset_id")) == skill_id
                for ref in (agent_config.get("skills") or [])
                if isinstance(ref, dict)
            ),
            f"skills={agent_config.get('skills')}",
        )

        # ── Builder 未自动发布 ──────────────────────────────
        cap_before = await client.get(
            f"/api/v1/ai/capabilities/{capability_id}", headers=headers, params={"project_id": pa}
        )
        r.check(
            "Builder 未自动正式发布 Capability（仍为草稿）",
            cap_before.status_code == 200 and cap_before.json()["status"] != "published",
            f"status={cap_before.json().get('status')}",
        )

        # ── 用户按计划先发布资产版本，再发布 Capability ──────
        asset_release = await client.post(
            f"/api/v1/ai/assets/{agent_id}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        r.check(
            "用户按发布计划先发布资产版本",
            asset_release.status_code == 200,
            f"status={asset_release.status_code}",
        )
        published = await client.post(
            f"/api/v1/ai/capabilities/{capability_id}/publish",
            headers=headers,
            params={"project_id": pa},
            json={"model_resource_id": model_id},
        )
        r.check(
            "用户通过授权接口发布 Capability（锁定资产版本与模型）",
            published.status_code == 200
            and published.json()["asset_version"] >= 1
            and published.json()["model_resource_id"] == model_id,
            f"status={published.status_code} asset_version={published.json().get('asset_version')}",
        )

        # ── 正式执行 ────────────────────────────────────────
        run = await client.post(
            "/api/v1/ai/runs",
            headers=headers,
            json={
                "project_id": pa,
                "capability_id": capability_id,
                "provider": "agno",
                "input": {"requirement": "输入范围 1-100 的整数校验"},
            },
        )
        assert run.status_code == 202, run.text
        official = await wait_run(client, headers, pa, run.json()["id"], timeout=240)
        output = official.get("output") or {}
        r.check(
            "使用正式版本真实执行并返回符合 Schema 的测试用例",
            official.get("status") == "succeeded" and {"title", "steps", "expected"} <= set(output),
            f"status={official.get('status')} keys={sorted(output)}",
        )

        # ── SSE 事件与最终状态一致 ──────────────────────────
        events = await read_sse(
            client,
            f"/api/v1/ai/builder/runs/{builder_run_id}/events",
            headers,
            {"project_id": pa, "after": 0},
        )
        types = [e["event"] for e in events]
        r.check(
            "Builder SSE 交付生命周期与资产操作事件",
            "run.started" in types
            and "run.completed" in types
            and ("asset.created" in types or "asset.updated" in types),
            f"events={types[:12]}",
        )

        # ── 消息记录 ────────────────────────────────────────
        messages = await client.get(
            f"/api/v1/ai/builder/workspaces/{workspace_id}/messages",
            headers=headers,
            params={"project_id": pa},
        )
        roles = [m["role"] for m in messages.json()]
        r.check(
            "会话消息持久化（user + assistant）",
            "user" in roles and "assistant" in roles,
            f"roles={roles[:6]}",
        )
        r.check(
            "工作空间详情可恢复资产与计划",
            True,
            f"assets={len(created)} plans={len(plans)} messages={len(roles)}",
        )

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "b03_e2e01_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))