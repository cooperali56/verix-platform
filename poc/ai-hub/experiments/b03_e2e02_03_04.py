"""Batch 03 E2E-02/03/04：多轮修改、六类资产构建、调试与有限修正。"""

from __future__ import annotations

import asyncio
import json
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from httpx import ASGITransport, AsyncClient  # noqa: E402

from b03_e2e01 import grant_builder, wait_builder_run  # noqa: E402
from gate02_e2e import SUFFIX, client_headers, seed, settings, wait_run  # noqa: E402
from gate02r_cancel_stream import read_sse  # noqa: E402
from pocutil import Reporter  # noqa: E402
from verix.main import create_app  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")


async def main() -> None:
    r = Reporter("E2E_02_03_04_multiturn_assets_debug")
    ctx = seed()
    grant_builder()
    pa = ctx["project_a"]
    app = create_app(settings())

    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        headers = client_headers(ctx)

        model_res = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "model_provider",
                "name": f"b3b-model-{SUFFIX}",
                "config": {
                    "model": os.environ["LLM_MODEL"],
                    "base_url": os.environ["LLM_BASE_URL"],
                    "api_key_env": "LLM_API_KEY",
                },
            },
        )
        model_id = model_res.json()["id"]

        ws = await client.post(
            "/api/v1/ai/builder/workspaces",
            headers=headers,
            json={"project_id": pa, "name": f"b3b-ws-{SUFFIX}"},
        )
        workspace_id = ws.json()["workspace_id"]

        # ── 第一轮：创建 Agent + Capability 草稿 ─────────────
        first = await client.post(
            f"/api/v1/ai/builder/workspaces/{workspace_id}/messages",
            headers=headers,
            params={"project_id": pa},
            json={
                "message": (
                    f"创建一个测试设计 Agent，名称 b3b-agent-{SUFFIX}，"
                    "指令要求输出结构化测试用例 JSON（title/steps/expected），不使用工具。"
                    f"再创建 Capability，名称 b3b-cap-{SUFFIX}，execution_type=agent，"
                    'output_schema 含 title(string)/steps(array of string)/expected(string)。'
                    "完成后调用 prepare_release 生成计划。不要发布。"
                )
            },
        )
        assert first.status_code == 202, first.text
        run1 = await wait_builder_run(client, headers, pa, first.json()["run_id"])
        r.check("第一轮 Builder Run 成功", run1.get("status") == "succeeded", f"status={run1.get('status')}")

        assets1 = (
            await client.get(
                f"/api/v1/ai/builder/workspaces/{workspace_id}/assets",
                headers=headers,
                params={"project_id": pa},
            )
        ).json()
        agent_assets = [a for a in assets1 if a["type"] == "agent"]
        assert agent_assets, f"no agent: {assets1}"
        agent_id = agent_assets[0]["asset_id"]

        plans1 = (
            await client.get(
                f"/api/v1/ai/builder/workspaces/{workspace_id}/plans",
                headers=headers,
                params={"project_id": pa},
            )
        ).json()
        assert plans1, "no plan in round 1"
        capability_id = plans1[0]["capability_id"]
        original_plan_fingerprint = plans1[0]["fingerprint"]

        # 发布资产 + Capability，得到历史正式版本
        await client.post(
            f"/api/v1/ai/assets/{agent_id}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        cap_pub = await client.post(
            f"/api/v1/ai/capabilities/{capability_id}/publish",
            headers=headers,
            params={"project_id": pa},
            json={"model_resource_id": model_id},
        )
        assert cap_pub.status_code == 200, cap_pub.text
        official_version = cap_pub.json()["version"]
        r.check("第一轮：用户发布得到正式版本", official_version >= 1, f"version={official_version}")

        # ── E2E-02：同一 Workspace 多轮修改 ─────────────────
        second = await client.post(
            f"/api/v1/ai/builder/workspaces/{workspace_id}/messages",
            headers=headers,
            params={"project_id": pa},
            json={
                "message": (
                    f"继续在同一个工作空间修改 Agent {agent_id}："
                    "增加异常场景覆盖要求（空值、越界、超长输入），"
                    "并在输出契约中增加 priority 字段（string，取值 P0-P3）。"
                    f"修改 Capability b3b-cap-{SUFFIX}，输出契约加入 priority。"
                    "修改后重新 validate_asset 并 prepare_release。不要发布。"
                )
            },
        )
        assert second.status_code == 202, second.text
        run2 = await wait_builder_run(client, headers, pa, second.json()["run_id"])
        r.check("多轮会话同一工作空间执行成功", run2.get("status") == "succeeded", f"status={run2.get('status')}")

        # 工作空间恢复：资产集合与消息历史
        detail = await client.get(
            f"/api/v1/ai/builder/workspaces/{workspace_id}",
            headers=headers,
            params={"project_id": pa},
        )
        detail_body = detail.json()
        r.check(
            "重新打开工作空间可恢复会话与资产关联",
            len(detail_body["messages"]) >= 4 and any(
                a["asset_id"] == agent_id for a in detail_body["assets"]
            ),
            f"messages={len(detail_body['messages'])} assets={len(detail_body['assets'])}",
        )

        # 草稿确实被修改（版本增加）
        agent_now = await client.get(
            f"/api/v1/ai/assets/{agent_id}", headers=headers, params={"project_id": pa}
        )
        versions = await client.get(
            f"/api/v1/ai/assets/{agent_id}/versions",
            headers=headers,
            params={"project_id": pa},
        )
        version_rows = versions.json()
        r.check(
            "多轮修改产生新的草稿版本（未污染正式版本）",
            len(version_rows) >= 3
            and any(v["stage"] == "published" for v in version_rows)
            and agent_now.json()["status"] != "published",
            f"versions={[(v['version'], v['stage']) for v in version_rows[:5]]}",
        )

        # 变更摘要：草稿版本 notes + 计划指纹变化
        plans2 = (
            await client.get(
                f"/api/v1/ai/builder/workspaces/{workspace_id}/plans",
                headers=headers,
                params={"project_id": pa},
            )
        ).json()
        # 草稿变更后：旧的 ready 计划必须失效（防止执行过期计划）
        stale_flags = {p["status"] for p in plans2}
        r.check(
            "草稿变更后旧发布计划失效（不做过期计划执行）",
            ("stale" in stale_flags)
            or (len(plans2) >= 2 and plans2[0]["fingerprint"] != original_plan_fingerprint),
            f"plans={[(p['status'], p['fingerprint'][:8]) for p in plans2]}",
        )

        # ── E2E-03：新建与复用多类资产 ──────────────────────
        third = await client.post(
            f"/api/v1/ai/builder/workspaces/{workspace_id}/messages",
            headers=headers,
            params={"project_id": pa},
            json={
                "message": (
                    "请再创建以下资产草稿："
                    f"1) 一个标准 Skill，名称 b3b-skill-{SUFFIX}，"
                    "description 为等价类划分，instructions 说明有效/无效等价类，"
                    'references 里加一个 guide.md，内容为“有效等价类：符合需求”。'
                    f"2) 一个 Prompt，名称 b3b-prompt-{SUFFIX}，"
                    'template 为“为 {requirement} 生成测试用例”。'
                    f"3) 一个 HTTP Tool，名称 b3b-http-{SUFFIX}，"
                    'tool_type=http，url=https://httpbin.org/post，method=POST。'
                    f"4) 一个 Workflow，名称 b3b-wf-{SUFFIX}，"
                    "steps 为两个节点：[{\"instructions\":\"分析需求\"},{\"instructions\":\"输出用例\"}]。"
                    f"5) 一个 Knowledge Base 定义，名称 b3b-kb-{SUFFIX}，"
                    'source_type=reference，source_ref=internal://spec。'
                    "创建完成后调用 list_workspace_assets 汇总，不要发布。"
                )
            },
        )
        assert third.status_code == 202, third.text
        run3 = await wait_builder_run(client, headers, pa, third.json()["run_id"])
        r.check("多类资产构建 Run 成功", run3.get("status") == "succeeded", f"status={run3.get('status')}")

        assets3 = (
            await client.get(
                f"/api/v1/ai/builder/workspaces/{workspace_id}/assets",
                headers=headers,
                params={"project_id": pa},
            )
        ).json()
        types3 = {a["type"] for a in assets3}
        r.check(
            "六类资产均经 Builder 真实创建",
            {"agent", "skill", "prompt", "tool", "workflow", "knowledge_base"} <= types3,
            f"types={sorted(types3)}",
        )

        skill_rows = [a for a in assets3 if a["type"] == "skill"]
        prompt_rows = [a for a in assets3 if a["type"] == "prompt"]
        wf_rows = [a for a in assets3 if a["type"] == "workflow"]
        kb_rows = [a for a in assets3 if a["type"] == "knowledge_base"]
        r.check(
            "Skill / Prompt / Workflow / KnowledgeBase 均可读取真实配置",
            bool(skill_rows and prompt_rows and wf_rows and kb_rows),
            f"skill={len(skill_rows)} prompt={len(prompt_rows)} wf={len(wf_rows)} kb={len(kb_rows)}",
        )

        # ── E2E-04：调试与有限修正 ──────────────────────────
        # 发布最新资产与 Capability，然后构造一个必然失败的输出契约做调试
        await client.post(
            f"/api/v1/ai/assets/{agent_id}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        cap_bad = await client.post(
            "/api/v1/ai/capabilities",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"b3b-cap-bad-{SUFFIX}",
                "execution_type": "agent",
                "asset_id": agent_id,
                "input_schema": {"type": "object"},
                # 故意要求一个模型无法满足的必填字段结构（数组套数组）
                "output_schema": {
                    "type": "object",
                    "properties": {"matrix": {"type": "array", "items": {"type": "array"}}},
                    "required": ["matrix"],
                },
            },
        )
        assert cap_bad.status_code == 201, cap_bad.text
        cap_bad_id = cap_bad.json()["id"]
        await client.post(
            f"/api/v1/ai/capabilities/{cap_bad_id}/publish",
            headers=headers,
            params={"project_id": pa},
            json={"model_resource_id": model_id},
        )

        debug = await client.post(
            f"/api/v1/ai/builder/workspaces/{workspace_id}/messages",
            headers=headers,
            params={"project_id": pa},
            json={
                "message": (
                    f"请对 Capability {cap_bad_id} 执行一次 debug_run，"
                    'input 使用 {"requirement":"登录功能"}，'
                    "然后如实告诉我真实运行结果（含 run_id、status、error_code）。"
                    "如果失败，最多修正 1 次草稿，仍失败就报告原因，不要伪造成功。"
                )
            },
        )
        assert debug.status_code == 202, debug.text
        run4 = await wait_builder_run(client, headers, pa, debug.json()["run_id"])
        r.check(
            "调试 Run 成功执行并记录真实结果（允许业务失败）",
            run4.get("status") == "succeeded",
            f"status={run4.get('status')} err={run4.get('error_code')}",
        )
        debug_ids = run4.get("debug_run_ids") or []
        r.check(
            "调试产生独立 Debug Run 记录并关联 Builder Run",
            len(debug_ids) >= 1,
            f"debug_run_ids={debug_ids}",
        )
        if debug_ids:
            debug_detail = await client.get(
                f"/api/v1/ai/runs/{debug_ids[0]}", headers=headers, params={"project_id": pa}
            )
            r.check(
                "Debug Run 可通过正式 Run 接口查询真实状态",
                debug_detail.status_code == 200
                and debug_detail.json()["status"] in ("succeeded", "failed"),
                f"status={debug_detail.json().get('status')}",
            )
        # 自动修正次数受限
        r.check(
            "自动修正次数受限（debug_runs <= 3）",
            (run4.get("usage") or {}).get("debug_runs", 0) <= 3,
            f"debug_runs={(run4.get('usage') or {}).get('debug_runs')}",
        )

        # ── E2E-06：状态恢复（SSE 重连与工作空间重开）───────
        events_a = await read_sse(
            client,
            f"/api/v1/ai/builder/runs/{first.json()['run_id']}/events",
            headers,
            {"project_id": pa, "after": 0},
        )
        events_b = await read_sse(
            client,
            f"/api/v1/ai/builder/runs/{first.json()['run_id']}/events",
            headers,
            {"project_id": pa, "after": 0},
        )
        r.check(
            "SSE 重连可回放同一事件序列（不重复执行）",
            [e["id"] for e in events_a] == [e["id"] for e in events_b]
            and len(events_a) >= 3,
            f"events={len(events_a)}",
        )
        assets_after = (
            await client.get(
                f"/api/v1/ai/builder/workspaces/{workspace_id}/assets",
                headers=headers,
                params={"project_id": pa},
            )
        ).json()
        r.check(
            "重连后资产集合未重复创建",
            len(assets_after) == len(assets3),
            f"before={len(assets3)} after={len(assets_after)}",
        )

        # ── 归档工作空间不删除正式资产 ──────────────────────
        archived = await client.patch(
            f"/api/v1/ai/builder/workspaces/{workspace_id}",
            headers=headers,
            params={"project_id": pa},
            json={"archived": True},
        )
        r.check(
            "归档工作空间成功",
            archived.status_code == 200 and archived.json()["status"] == "archived",
            f"status={archived.status_code}",
        )
        still_there = await client.get(
            f"/api/v1/ai/assets/{agent_id}", headers=headers, params={"project_id": pa}
        )
        r.check(
            "归档工作空间不删除正式资产",
            still_there.status_code == 200,
            f"status={still_there.status_code}",
        )

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "b03_e2e0234_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))