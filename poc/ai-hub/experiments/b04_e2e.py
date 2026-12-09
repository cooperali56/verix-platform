"""Batch 04 E2E-01/02/05/06：Scene 执行、能力替换、可靠性、溯源。

测试夹具明确标注为 TEST；真实业务场景（BIZ-01/02）的采用路径标记 BLOCKED。
"""

from __future__ import annotations

import asyncio
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402

from b03_e2e01 import grant_builder  # noqa: E402
from gate02_e2e import SUFFIX, client_headers, mint_token, seed, settings, wait_run  # noqa: E402
from gate02r_cancel_stream import read_sse  # noqa: E402
from pocutil import Reporter  # noqa: E402
from verix.main import create_app  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
SYNC_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"

SCENE = "test.integration.echo"
REAL_SCENE = "testcase.generate"


def grant_integration() -> None:
    codes = (
        "ai:scene:read",
        "ai:scene:bind",
        "ai:scene:execute",
        "ai:candidate:read",
        "ai:candidate:adopt",
        "ai:feedback:write",
    )
    engine = create_engine(SYNC_URL)
    with engine.begin() as conn:
        for code in codes:
            conn.execute(
                text(
                    "INSERT INTO identity_role_permissions (role_id, permission_code) "
                    "SELECT r.id, :code FROM identity_roles r "
                    "JOIN identity_user_roles ur ON ur.role_id = r.id "
                    "JOIN identity_users u ON u.id = ur.user_id "
                    "WHERE u.username LIKE 'g2-admin%' ON CONFLICT DO NOTHING"
                ),
                {"code": code},
            )
    engine.dispose()


async def make_capability(
    client: AsyncClient,
    headers: dict[str, str],
    project_id: str,
    name: str,
    model_id: str,
    *,
    output_schema: dict,
) -> str:
    agent = await client.post(
        "/api/v1/ai/assets",
        headers=headers,
        json={
            "project_id": project_id,
            "type": "agent",
            "name": name,
            "config": {
                "instructions": "输出 JSON 测试用例，字段 title/steps/expected/priority。",
                "tools": [],
            },
        },
    )
    assert agent.status_code == 201, agent.text
    asset_id = agent.json()["id"]
    await client.post(
        f"/api/v1/ai/assets/{asset_id}/publish",
        headers=headers,
        params={"project_id": project_id},
        json={},
    )
    cap = await client.post(
        "/api/v1/ai/capabilities",
        headers=headers,
        json={
            "project_id": project_id,
            "name": name.replace("asset", "cap"),
            "execution_type": "agent",
            "asset_id": asset_id,
            "input_schema": {
                "type": "object",
                "properties": {"requirement": {"type": "string"}},
            },
            "output_schema": output_schema,
        },
    )
    assert cap.status_code == 201, cap.text
    cap_id = cap.json()["id"]
    published = await client.post(
        f"/api/v1/ai/capabilities/{cap_id}/publish",
        headers=headers,
        params={"project_id": project_id},
        json={"model_resource_id": model_id},
    )
    assert published.status_code == 200, published.text
    return cap_id


async def main() -> None:
    r = Reporter("E2E_04_scene_execution_reliability")
    ctx = seed()
    grant_builder()
    grant_integration()
    pa = ctx["project_a"]
    app = create_app(settings())

    # 安装测试夹具（明确标注 TEST）
    from verix.modules.ai_hub import integration_fixture

    integration_fixture.install()

    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

        engine = create_async_engine(
            "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"
        )
        await integration_fixture.ensure_fixture_table(
            async_sessionmaker(engine, expire_on_commit=False)
        )
        await engine.dispose()

        headers = client_headers(ctx)

        model_res = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "model_provider",
                "name": f"b4-model-{SUFFIX}",
                "config": {
                    "model": os.environ["LLM_MODEL"],
                    "base_url": os.environ["LLM_BASE_URL"],
                    "api_key_env": "LLM_API_KEY",
                },
            },
        )
        assert model_res.status_code == 201, model_res.text
        model_id = model_res.json()["id"]

        schema_v1 = {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "steps": {"type": "array", "items": {"type": "string"}},
                "expected": {"type": "string"},
            },
            "required": ["title", "steps", "expected"],
        }
        cap_a = await make_capability(client, headers, pa, f"b4-asset-a-{SUFFIX}", model_id, output_schema=schema_v1)
        cap_b = await make_capability(client, headers, pa, f"b4-asset-b-{SUFFIX}", model_id, output_schema=schema_v1)

        # ── E2E-01：注册/查询 Scene 与兼容 Capability ───────
        scenes = await client.get("/api/v1/ai/integration/scenes", headers=headers)
        r.check(
            "Scene 目录可查询（含契约版本与风险等级）",
            scenes.status_code == 200
            and any(s["scene_key"] == SCENE for s in scenes.json())
            and all(s["contract_version"] for s in scenes.json()),
            f"count={len(scenes.json())}",
        )
        compat = await client.get(
            f"/api/v1/ai/integration/scenes/{SCENE}/capabilities",
            headers=headers,
            params={"project_id": pa},
        )
        compat_ids = {c["capability_id"] for c in compat.json()}
        r.check(
            "按契约兼容性筛选已发布 Capability",
            compat.status_code == 200 and {cap_a, cap_b} <= compat_ids,
            f"compatible={len(compat_ids)}",
        )

        # 不兼容 Capability 不得出现在候选（用 tool 类型构造不兼容）
        tool_asset = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "tool",
                "name": f"b4-tool-{SUFFIX}",
                "config": {"tool_type": "native", "command": "add"},
            },
        )
        await client.post(
            f"/api/v1/ai/assets/{tool_asset.json()['id']}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        tool_cap = await client.post(
            "/api/v1/ai/capabilities",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"b4-tool-cap-{SUFFIX}",
                "execution_type": "tool",
                "asset_id": tool_asset.json()["id"],
                "input_schema": {"type": "object"},
                "output_schema": {"type": "object"},
            },
        )
        tool_cap_id = tool_cap.json()["id"]
        await client.post(
            f"/api/v1/ai/capabilities/{tool_cap_id}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        compat2 = await client.get(
            f"/api/v1/ai/integration/scenes/{SCENE}/capabilities",
            headers=headers,
            params={"project_id": pa},
        )
        r.check(
            "不兼容 Capability 被排除（执行类型/契约不匹配）",
            tool_cap_id not in {c["capability_id"] for c in compat2.json()},
            f"compatible={len(compat2.json())}",
        )
        incompatible_bind = await client.post(
            "/api/v1/ai/integration/bindings",
            headers=headers,
            json={
                "project_id": pa,
                "scene_key": SCENE,
                "capability_id": tool_cap_id,
            },
        )
        r.check(
            "不兼容契约拒绝绑定（422）",
            incompatible_bind.status_code == 422,
            f"status={incompatible_bind.status_code}",
        )

        # ── 绑定与执行 ─────────────────────────────────────
        binding = await client.post(
            "/api/v1/ai/integration/bindings",
            headers=headers,
            json={"project_id": pa, "scene_key": SCENE, "capability_id": cap_a},
        )
        assert binding.status_code == 201, binding.text
        r.check(
            "绑定正式 Capability 版本（记录 revision）",
            binding.json()["capability_version"] >= 1 and binding.json()["revision"] == 1,
            f"binding={binding.json()['capability_id'][:8]} v={binding.json()['capability_version']}",
        )

        executed = await client.post(
            f"/api/v1/ai/integration/scenes/{SCENE}/execute",
            headers=headers,
            json={
                "project_id": pa,
                "scene_key": SCENE,
                "input": {"requirement": "登录功能：正确账号密码跳转首页"},
                "business_ref": {"object_type": "requirement", "object_id": "REQ-FIXTURE-1"},
            },
        )
        body = executed.json()
        r.check(
            "Scene 执行返回真实 Run 与候选结果",
            executed.status_code in (200, 202)
            and body.get("run_id")
            and body.get("candidate_id"),
            f"status={executed.status_code}",
        )
        run_detail = await client.get(
            f"/api/v1/ai/runs/{body['run_id']}", headers=headers, params={"project_id": pa}
        )
        r.check(
            "Run 使用绑定的正式版本且执行成功",
            run_detail.status_code == 200
            and run_detail.json()["status"] == "succeeded"
            and run_detail.json()["capability_id"] == cap_a
            and run_detail.json()["capability_version"] == binding.json()["capability_version"],
            f"status={run_detail.json().get('status')} v={run_detail.json().get('capability_version')}",
        )
        candidate = await client.get(
            f"/api/v1/ai/integration/candidates/{body['candidate_id']}",
            headers=headers,
            params={"project_id": pa},
        )
        cbody = candidate.json()
        r.check(
            "候选结果经过 Scene 契约校验并结构化映射",
            candidate.status_code == 200 and cbody["item_count"] >= 1,
            f"items={cbody.get('item_count')} status={cbody.get('status')}",
        )

        # ── E2E-02：能力替换 ───────────────────────────────
        rebind = await client.post(
            "/api/v1/ai/integration/bindings",
            headers=headers,
            json={"project_id": pa, "scene_key": SCENE, "capability_id": cap_b},
        )
        r.check(
            "绑定更新到另一兼容 Capability",
            rebind.status_code == 201 and rebind.json()["revision"] == 2,
            f"revision={rebind.json().get('revision')}",
        )
        executed_b = await client.post(
            f"/api/v1/ai/integration/scenes/{SCENE}/execute",
            headers=headers,
            json={
                "project_id": pa,
                "scene_key": SCENE,
                "input": {"requirement": "注册功能：手机号校验"},
            },
        )
        run_b = await client.get(
            f"/api/v1/ai/runs/{executed_b.json()['run_id']}",
            headers=headers,
            params={"project_id": pa},
        )
        r.check(
            "切换绑定后业务调用不变，新 Run 使用新 Capability",
            run_b.json()["capability_id"] == cap_b,
            f"cap={run_b.json()['capability_id'][:8]}",
        )
        old_run = await client.get(
            f"/api/v1/ai/runs/{body['run_id']}", headers=headers, params={"project_id": pa}
        )
        r.check(
            "历史 Run 仍绑定原 Capability（不受绑定变更影响）",
            old_run.json()["capability_id"] == cap_a,
            f"cap={old_run.json()['capability_id'][:8]}",
        )

        # ── 采用（测试夹具）────────────────────────────────
        adopted = await client.post(
            f"/api/v1/ai/integration/candidates/{body['candidate_id']}/adopt",
            headers=headers,
            json={"project_id": pa, "indexes": [0]},
        )
        r.check(
            "测试夹具适配器完成采用并返回真实业务对象 ID（TEST）",
            adopted.status_code == 200 and adopted.json()["adopted_refs"],
            f"status={adopted.status_code} refs={len(adopted.json().get('adopted_refs') or [])}",
        )
        if adopted.status_code == 200:
            object_id = adopted.json()["adopted_refs"][0]["object_id"]
            engine_sync = create_engine(SYNC_URL)
            with engine_sync.connect() as conn:
                row = conn.execute(
                    text("SELECT title FROM ai_fixture.objects WHERE id=:i"),
                    {"i": object_id},
                ).first()
            engine_sync.dispose()
            r.check(
                "夹具业务表实际落库（真实写入，非模型文本）",
                row is not None and bool(row[0]),
                f"row={row}",
            )
            # 幂等：重复采用不重复创建
            again = await client.post(
                f"/api/v1/ai/integration/candidates/{body['candidate_id']}/adopt",
                headers=headers,
                json={"project_id": pa, "indexes": [0]},
            )
            engine_sync = create_engine(SYNC_URL)
            with engine_sync.connect() as conn:
                count = conn.execute(
                    text("SELECT count(*) FROM ai_fixture.objects WHERE project_id=:p"),
                    {"p": pa},
                ).scalar()
            engine_sync.dispose()
            r.check(
                "重复采用幂等（不重复创建业务数据）",
                again.status_code == 200 and count == 1,
                f"count={count}",
            )

        # ── 真实业务场景：模块未就绪必须 BLOCKED ────────────
        real_bind = await client.post(
            "/api/v1/ai/integration/bindings",
            headers=headers,
            json={"project_id": pa, "scene_key": REAL_SCENE, "capability_id": cap_b},
        )
        # testcase.generate 要求 output_schema 含 test_cases；此处应因不兼容被拒绝
        r.check(
            "BIZ-01 Scene 契约严格（不匹配的 Capability 不能绑定）",
            real_bind.status_code == 422,
            f"status={real_bind.status_code}",
        )

        adapters = await client.get("/api/v1/ai/integration/adapters", headers=headers)
        r.check(
            "适配器就绪度可查询且区分测试夹具",
            adapters.status_code == 200
            and adapters.json()["savers"].get(SCENE, {}).get("test_fixture") is True
            and REAL_SCENE not in adapters.json()["savers"],
            f"savers={sorted(adapters.json()['savers'])}",
        )

        # ── E2E-05：可靠性与幂等 ───────────────────────────
        idem = str(__import__("uuid").uuid4())
        first_idem = await client.post(
            f"/api/v1/ai/integration/scenes/{SCENE}/execute",
            headers={**headers, "Idempotency-Key": idem},
            json={"project_id": pa, "scene_key": SCENE, "input": {"requirement": "幂等测试"}},
        )
        second_idem = await client.post(
            f"/api/v1/ai/integration/scenes/{SCENE}/execute",
            headers={**headers, "Idempotency-Key": idem},
            json={"project_id": pa, "scene_key": SCENE, "input": {"requirement": "幂等测试"}},
        )
        r.check(
            "重复提交幂等（同一候选、不重复执行）",
            first_idem.json()["candidate_id"] == second_idem.json()["candidate_id"],
            f"first={first_idem.json()['candidate_id'][:8]}",
        )

        events_a = await read_sse(
            client,
            f"/api/v1/ai/runs/{body['run_id']}/events",
            headers,
            {"project_id": pa},
        )
        events_b = await read_sse(
            client,
            f"/api/v1/ai/runs/{body['run_id']}/events",
            headers,
            {"project_id": pa},
        )
        r.check(
            "SSE 断线重连可回放且不重复执行",
            [e["id"] for e in events_a] == [e["id"] for e in events_b] and len(events_a) >= 1,
            f"events={len(events_a)}",
        )

        # 取消（异步执行前的 Run 已终态，改验证终态不可取消语义）
        cancel = await client.post(
            f"/api/v1/ai/runs/{body['run_id']}/cancel",
            headers=headers,
            params={"project_id": pa},
        )
        r.check(
            "已终态 Run 取消幂等（不破坏状态）",
            cancel.status_code == 200 and cancel.json()["status"] == "succeeded",
            f"status={cancel.json().get('status')}",
        )

        # ── E2E-06：反馈与溯源 ─────────────────────────────
        feedback = await client.post(
            "/api/v1/ai/integration/feedback",
            headers=headers,
            json={
                "project_id": pa,
                "scene_key": SCENE,
                "run_id": body["run_id"],
                "candidate_id": body["candidate_id"],
                "verdict": "valid",
                "adoption": "partial",
                "reason": "部分步骤缺失",
                "edited_summary": "用户补充了 2 条步骤",
            },
        )
        r.check(
            "业务反馈可提交（含 verdict/adoption/reason）",
            feedback.status_code == 201 and feedback.json()["business_number"].startswith("BFB-"),
            f"status={feedback.status_code}",
        )
        if adopted.status_code == 200:
            object_id = adopted.json()["adopted_refs"][0]["object_id"]
            trace = await client.get(
                "/api/v1/ai/integration/trace",
                headers=headers,
                params={"project_id": pa, "object_type": "integration_fixture", "object_id": object_id},
            )
            trace_body = trace.json()
            r.check(
                "按业务对象可反查 Run / Scene / Capability 版本 / 采用结果",
                trace.status_code == 200
                and trace_body
                and trace_body[0]["run_id"] == body["run_id"]
                and trace_body[0]["scene_key"] == SCENE
                and trace_body[0]["capability_version"] >= 1,
                f"traces={len(trace_body)} feedback={trace_body[0]['feedback_count'] if trace_body else 0}",
            )

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "b04_e2e_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))