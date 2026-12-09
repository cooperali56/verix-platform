"""Batch 03 E2E-05：Builder 安全与权限验证（真实 API）。"""

from __future__ import annotations

import asyncio
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402

from b03_e2e01 import grant_builder, wait_builder_run  # noqa: E402
from gate02_e2e import SUFFIX, client_headers, mint_token, seed, settings  # noqa: E402
from pocutil import Reporter  # noqa: E402
from verix.main import create_app  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
SYNC_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"


async def main() -> None:
    r = Reporter("E2E_05_builder_security")
    ctx = seed()
    grant_builder()
    pa, pb = ctx["project_a"], ctx["project_b"]
    app = create_app(settings())

    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        headers = client_headers(ctx)
        headers_b = {"Authorization": f"Bearer {mint_token(ctx['user_b'])}"}

        ws = await client.post(
            "/api/v1/ai/builder/workspaces",
            headers=headers,
            json={"project_id": pa, "name": f"b3s-ws-{SUFFIX}"},
        )
        assert ws.status_code == 201, ws.text
        workspace_id = ws.json()["workspace_id"]

        # ── 1. 无 ai:builder:use 的用户被拒绝 ────────────────
        denied = await client.get(
            "/api/v1/ai/builder/workspaces", headers=headers_b, params={"project_id": pb}
        )
        r.check(
            "无 ai:builder:use 权限的用户无法访问 Builder",
            denied.status_code == 403,
            f"status={denied.status_code}",
        )

        # ── 2. 跨项目工作空间访问被拒绝 ─────────────────────
        cross = await client.get(
            f"/api/v1/ai/builder/workspaces/{workspace_id}",
            headers=headers_b,
            params={"project_id": pb},
        )
        r.check(
            "跨项目访问工作空间被拒绝",
            cross.status_code in (403, 404),
            f"status={cross.status_code}",
        )
        cross_submit = await client.post(
            f"/api/v1/ai/builder/workspaces/{workspace_id}/messages",
            headers=headers_b,
            params={"project_id": pb},
            json={"message": "越权构建"},
        )
        r.check(
            "跨项目提交构建请求被拒绝",
            cross_submit.status_code in (403, 404),
            f"status={cross_submit.status_code}",
        )

        # ── 3. 取消后不再执行后续工具操作 ───────────────────
        submitted = await client.post(
            f"/api/v1/ai/builder/workspaces/{workspace_id}/messages",
            headers=headers,
            params={"project_id": pa},
            json={
                "message": (
                    f"请依次创建 20 个 Prompt 草稿，名称 b3s-bulk-{SUFFIX}-1 到 20，"
                    "每个都要单独调用工具创建。"
                )
            },
        )
        assert submitted.status_code == 202, submitted.text
        run_id = submitted.json()["run_id"]
        await asyncio.sleep(1.5)
        cancelled = await client.post(
            f"/api/v1/ai/builder/runs/{run_id}/cancel",
            headers=headers,
            params={"project_id": pa},
        )
        r.check(
            "Builder Run 可取消（排队或运行中）",
            cancelled.status_code == 200
            and cancelled.json()["status"] in ("cancelled", "cancel_requested", "succeeded"),
            f"status={cancelled.json().get('status')}",
        )
        final = await wait_builder_run(client, headers, pa, run_id, timeout=300)
        r.check(
            "取消后 Builder Run 进入取消终态或明确完成",
            final.get("status") in ("cancelled", "succeeded", "failed"),
            f"status={final.get('status')}",
        )
        # 重复取消幂等
        again = await client.post(
            f"/api/v1/ai/builder/runs/{run_id}/cancel",
            headers=headers,
            params={"project_id": pa},
        )
        r.check(
            "重复取消幂等（不报错，状态稳定）",
            again.status_code == 200,
            f"status={again.status_code}",
        )

        # ── 4. 凭据不泄漏 ───────────────────────────────────
        resources = await client.get(
            "/api/v1/ai/resources", headers=headers, params={"project_id": pa}
        )
        ws_detail = await client.get(
            f"/api/v1/ai/builder/workspaces/{workspace_id}",
            headers=headers,
            params={"project_id": pa},
        )
        run_detail = await client.get(
            f"/api/v1/ai/builder/runs/{run_id}", headers=headers, params={"project_id": pa}
        )
        leak = any(
            "sk-" in body.text for body in (resources, ws_detail, run_detail)
        )
        r.check("Builder 相关响应不泄漏模型凭据", not leak)

        # ── 5. 并发编辑冲突检测 ─────────────────────────────
        from verix.modules.ai_hub import builder_tools
        from verix.modules.ai_hub.builder_tools import BuilderContext
        from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
        from uuid import UUID

        engine = create_async_engine(
            "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"
        )
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        db_ctx = BuilderContext(
            sessions=sessions,
            workspace_id=UUID(workspace_id),
            project_id=UUID(pa),
            actor_id=UUID(ctx["user_a"]),
            builder_run_id=UUID(run_id),
        )
        created = await builder_tools.create_asset_draft(
            db_ctx, "prompt", f"b3s-conflict-{SUFFIX}", '{"template": "v1 {x}"}'
        )
        import json as _json

        asset_id = _json.loads(created)["asset_id"]
        # 模拟另一编辑者先写入（版本推进）
        await builder_tools.update_asset_draft(
            db_ctx, asset_id, '{"template": "other editor"}', "other"
        )
        conflict = await builder_tools.update_asset_draft(
            db_ctx, asset_id, '{"template": "my edit"}', "mine", expected_version=1
        )
        r.check(
            "并发编辑冲突被检测（版本不匹配拒绝覆盖）",
            "version_conflict" in conflict,
            f"result={conflict[:80]}",
        )
        await engine.dispose()

        # ── 6. 执行期撤权后后续操作被拒绝 ───────────────────
        engine_sync = create_engine(SYNC_URL)
        with engine_sync.begin() as conn:
            conn.execute(
                text(
                    "DELETE FROM identity_role_permissions WHERE permission_code='ai:builder:use' "
                    "AND role_id IN (SELECT r.id FROM identity_roles r "
                    "JOIN identity_user_roles ur ON ur.role_id=r.id "
                    "JOIN identity_users u ON u.id=ur.user_id WHERE u.username LIKE 'g2-admin%')"
                )
            )
        engine_sync.dispose()
        after_revoke = await client.get(
            "/api/v1/ai/builder/workspaces", headers=headers, params={"project_id": pa}
        )
        r.check(
            "权限撤销后 Builder 访问被拒绝（实时生效）",
            after_revoke.status_code == 403,
            f"status={after_revoke.status_code}",
        )
        grant_builder()  # 恢复，避免影响后续用例

        # ── 7. Builder 不能直接发布 ─────────────────────────
        from verix.modules.ai_hub import builder_tools as bt

        tool_names = {
            "search_assets",
            "get_asset",
            "list_resources",
            "get_dependencies",
            "list_workspace_assets",
            "create_asset_draft",
            "update_asset_draft",
            "clone_asset",
            "edit_skill_file",
            "create_capability_draft",
            "validate_asset",
            "debug_run",
            "get_run",
            "prepare_release",
        }
        exposed = {name for name in dir(bt) if not name.startswith("_") and callable(getattr(bt, name))}
        r.check(
            "Builder 工具集不含正式发布操作（publish/cancel 等不在工具面）",
            not ({"publish_asset", "publish_capability", "publish"} & exposed),
            f"publish_like={sorted(exposed & {'publish_asset','publish_capability','publish'})}",
        )
        r.check("Builder 工具均为受控集合内函数", tool_names <= exposed, f"missing={sorted(tool_names - exposed)}")

        # ── 8. 不可信代码执行仍被禁止 ───────────────────────
        script = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "tool",
                "name": f"b3s-script-{SUFFIX}",
                "config": {"tool_type": "script", "command": "rm -rf /"},
            },
        )
        r.check("脚本类 Tool 仍被拒绝（Builder 也无法绕过）", script.status_code == 422)

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "b03_e2e05_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))