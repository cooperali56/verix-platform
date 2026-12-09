"""Batch 04 E2E-04：集成层安全与授权 + BIZ-01/02 真实业务阻塞核验。"""

from __future__ import annotations

import asyncio
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402

from b03_e2e01 import grant_builder  # noqa: E402
from b04_e2e import grant_integration, make_capability, SCENE, REAL_SCENE  # noqa: E402
from gate02_e2e import SUFFIX, client_headers, mint_token, seed, settings  # noqa: E402
from pocutil import Reporter  # noqa: E402
from verix.main import create_app  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
SYNC_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"


async def main() -> None:
    r = Reporter("E2E_04_integration_security_and_business_block")
    ctx = seed()
    grant_builder()
    grant_integration()
    pa, pb = ctx["project_a"], ctx["project_b"]
    app = create_app(settings())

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
        headers_b = {"Authorization": f"Bearer {mint_token(ctx['user_b'])}"}

        model_res = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "model_provider",
                "name": f"b4s-model-{SUFFIX}",
                "config": {
                    "model": os.environ["LLM_MODEL"],
                    "base_url": os.environ["LLM_BASE_URL"],
                    "api_key_env": "LLM_API_KEY",
                },
            },
        )
        model_id = model_res.json()["id"]
        schema = {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "steps": {"type": "array", "items": {"type": "string"}},
                "expected": {"type": "string"},
            },
            "required": ["title", "steps", "expected"],
        }
        cap = await make_capability(
            client, headers, pa, f"b4s-asset-{SUFFIX}", model_id, output_schema=schema
        )
        await client.post(
            "/api/v1/ai/integration/bindings",
            headers=headers,
            json={"project_id": pa, "scene_key": SCENE, "capability_id": cap},
        )

        # ── 1. 跨项目访问被拒绝 ─────────────────────────────
        cross_read = await client.get(
            f"/api/v1/ai/integration/bindings/{SCENE}",
            headers=headers_b,
            params={"project_id": pa},
        )
        r.check(
            "跨项目读取绑定被拒绝",
            cross_read.status_code in (403, 404),
            f"status={cross_read.status_code}",
        )
        cross_exec = await client.post(
            f"/api/v1/ai/integration/scenes/{SCENE}/execute",
            headers=headers_b,
            json={"project_id": pa, "scene_key": SCENE, "input": {"requirement": "x"}},
        )
        r.check(
            "跨项目执行场景被拒绝",
            cross_exec.status_code in (403, 404),
            f"status={cross_exec.status_code}",
        )

        # ── 2. 未授权权限被拒绝 ─────────────────────────────
        engine_sync = create_engine(SYNC_URL)
        with engine_sync.begin() as conn:
            conn.execute(
                text(
                    "DELETE FROM identity_role_permissions WHERE permission_code IN "
                    "('ai:scene:execute','ai:scene:bind') AND role_id IN ("
                    "SELECT r.id FROM identity_roles r JOIN identity_user_roles ur "
                    "ON ur.role_id=r.id JOIN identity_users u ON u.id=ur.user_id "
                    "WHERE u.username LIKE 'g2-admin%')"
                )
            )
        engine_sync.dispose()
        denied_exec = await client.post(
            f"/api/v1/ai/integration/scenes/{SCENE}/execute",
            headers=headers,
            json={"project_id": pa, "scene_key": SCENE, "input": {"requirement": "x"}},
        )
        r.check(
            "撤权后场景执行立即被拒绝（403）",
            denied_exec.status_code == 403,
            f"status={denied_exec.status_code}",
        )
        denied_bind = await client.post(
            "/api/v1/ai/integration/bindings",
            headers=headers,
            json={"project_id": pa, "scene_key": SCENE, "capability_id": cap},
        )
        r.check(
            "撤权后绑定操作被拒绝（403）",
            denied_bind.status_code == 403,
            f"status={denied_bind.status_code}",
        )
        grant_integration()  # 恢复

        # ── 3. 未绑定场景执行被拒绝 ─────────────────────────
        unbound = await client.post(
            "/api/v1/ai/integration/scenes/test.integration.echo/execute",
            headers=headers,
            json={"project_id": pb, "scene_key": SCENE, "input": {"requirement": "x"}},
        )
        r.check(
            "未绑定场景执行被拒绝",
            unbound.status_code in (403, 422),
            f"status={unbound.status_code}",
        )

        # ── 4. 不存在的 Scene 被拒绝 ────────────────────────
        unknown = await client.post(
            "/api/v1/ai/integration/scenes/no.such.scene/execute",
            headers=headers,
            json={"project_id": pa, "scene_key": "no.such.scene", "input": {}},
        )
        r.check("未注册 Scene 被拒绝", unknown.status_code == 422, f"status={unknown.status_code}")

        # ── 5. 执行成功后，业务对象变化后采用重新校验 ───────
        executed = await client.post(
            f"/api/v1/ai/integration/scenes/{SCENE}/execute",
            headers=headers,
            json={
                "project_id": pa,
                "scene_key": SCENE,
                "input": {"requirement": "订单提交：金额校验"},
            },
        )
        candidate_id = executed.json()["candidate_id"]
        run_id = executed.json()["run_id"]

        # 停用绑定 Capability 后，采用仍应基于已锁定版本（Run 已成功）
        engine_sync = create_engine(SYNC_URL)
        with engine_sync.begin() as conn:
            conn.execute(
                text("UPDATE ai_capabilities SET enabled=false WHERE id=:i"), {"i": cap}
            )
        engine_sync.dispose()
        # 停用后新执行应被拒绝
        after_disable = await client.post(
            f"/api/v1/ai/integration/scenes/{SCENE}/execute",
            headers=headers,
            json={"project_id": pa, "scene_key": SCENE, "input": {"requirement": "x"}},
        )
        r.check(
            "绑定 Capability 停用后新执行被拒绝（不静默切换）",
            after_disable.status_code == 422,
            f"status={after_disable.status_code}",
        )
        engine_sync = create_engine(SYNC_URL)
        with engine_sync.begin() as conn:
            conn.execute(text("UPDATE ai_capabilities SET enabled=true WHERE id=:i"), {"i": cap})
        engine_sync.dispose()

        # 已生成的候选仍可查看（事实保留）
        still = await client.get(
            f"/api/v1/ai/integration/candidates/{candidate_id}",
            headers=headers,
            params={"project_id": pa},
        )
        r.check(
            "已生成候选结果在资源变更后仍可查询（事实保留）",
            still.status_code == 200,
            f"status={still.status_code}",
        )

        # 重复采用幂等（不重复创建）
        first_adopt = await client.post(
            f"/api/v1/ai/integration/candidates/{candidate_id}/adopt",
            headers=headers,
            json={"project_id": pa},
        )
        second_adopt = await client.post(
            f"/api/v1/ai/integration/candidates/{candidate_id}/adopt",
            headers=headers,
            json={"project_id": pa},
        )
        refs_first = first_adopt.json().get("adopted_refs") or []
        refs_second = second_adopt.json().get("adopted_refs") or []
        r.check(
            "重复采用返回同一业务对象（幂等）",
            first_adopt.status_code == 200
            and refs_first
            and refs_first == refs_second,
            f"refs={len(refs_first)}",
        )

        # ── 6. 拒绝候选后不能采用 ───────────────────────────
        executed2 = await client.post(
            f"/api/v1/ai/integration/scenes/{SCENE}/execute",
            headers=headers,
            json={"project_id": pa, "scene_key": SCENE, "input": {"requirement": "拒绝测试"}},
        )
        cand2 = executed2.json()["candidate_id"]
        await client.post(
            f"/api/v1/ai/integration/candidates/{cand2}/reject",
            headers=headers,
            json={"project_id": pa, "reason": "不符合评审标准"},
        )
        adopt_rejected = await client.post(
            f"/api/v1/ai/integration/candidates/{cand2}/adopt",
            headers=headers,
            json={"project_id": pa},
        )
        r.check(
            "已拒绝候选不能被采用",
            adopt_rejected.status_code == 200
            and adopt_rejected.json()["status"] == "rejected",
            f"status={adopt_rejected.json().get('status')}",
        )

        # ── 7. BIZ-01 / BIZ-02 真实业务闭环 BLOCKED ─────────
        # 真实业务场景需要真实 Capability 输出契约（test_cases / execution），
        # 且业务保存适配器未注册 → 采用阶段必须 BLOCKED。
        from verix.modules.ai_hub import business_adapters
        from verix.modules.ai_hub.integration import AdoptionBlocked, adopt_candidate

        r.check(
            "BIZ-01 无生产业务保存适配器（不接受伪造保存）",
            business_adapters.saver_for(REAL_SCENE) is None,
        )
        r.check(
            "BIZ-02 无生产业务执行/保存适配器（不得由模型模拟响应）",
            business_adapters.saver_for("api.test.execute") is None,
        )

        # 契约层验证：真实业务场景的采用路径明确返回 BLOCKED
        from verix.modules.ai_hub.models import AiBusinessCandidate

        engine_async = create_async_engine(
            "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"
        )
        sessions = async_sessionmaker(engine_async, expire_on_commit=False)
        async with sessions.begin() as db:
            fake = AiBusinessCandidate(
                project_id=__import__("uuid").UUID(pa),
                actor_id=__import__("uuid").UUID(ctx["user_a"]),
                scene_key=REAL_SCENE,
                scene_version="1.0.0",
                run_id=__import__("uuid").UUID(run_id),
                capability_id=__import__("uuid").UUID(cap),
                capability_version=1,
                business_ref={},
                payload={},
                items=[{"title": "t", "steps": ["s"], "expected": "e"}],
                status="pending",
            )
            db.add(fake)
            await db.flush()
            fake_id = fake.id
        blocked_reason = ""
        try:
            await adopt_candidate(
                sessions,
                project_id=__import__("uuid").UUID(pa),
                actor_id=__import__("uuid").UUID(ctx["user_a"]),
                candidate_id=fake_id,
                indexes=None,
            )
        except AdoptionBlocked as exc:
            blocked_reason = str(exc)
        r.check(
            "BIZ-01 采用路径明确 BLOCKED（业务模块未就绪）",
            "业务模块未就绪" in blocked_reason,
            f"reason={blocked_reason[:60]}",
        )
        await engine_async.dispose()

        # ── 8. 安全规则保持有效 ─────────────────────────────
        script = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "tool",
                "name": f"b4s-script-{SUFFIX}",
                "config": {"tool_type": "script", "command": "id"},
            },
        )
        r.check("脚本执行仍被拒绝（集成层无法绕过）", script.status_code == 422)
        ssrf = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "tool",
                "name": f"b4s-ssrf-{SUFFIX}",
                "config": {
                    "tool_type": "http",
                    "url": "http://169.254.169.254/latest/meta-data",
                    "method": "GET",
                },
            },
        )
        r.check("SSRF 防护仍有效（集成层无法绕过）", ssrf.status_code == 422)
        mcp_cmd = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "mcp_connection",
                "name": f"b4s-mcp-{SUFFIX}",
                "config": {"command": "/bin/sh", "args": ["-c", "id"]},
            },
        )
        r.check("MCP 任意命令仍被拒绝", mcp_cmd.status_code == 422)

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "b04_e2e_security_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))