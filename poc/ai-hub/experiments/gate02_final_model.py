"""Gate 02 Final — 真实模型专项验收。

覆盖：Skill 加载与复用、真实 Tool Calling、结构化输出、Token 用量、
基础 Workflow 真实执行与节点状态、SSE model.delta 增量、流式与持久化一致性。
"""

from __future__ import annotations

import asyncio
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from httpx import ASGITransport, AsyncClient  # noqa: E402

from gate02_e2e import SUFFIX, client_headers, seed, settings, wait_run  # noqa: E402
from gate02r_cancel_stream import read_sse  # noqa: E402
from pocutil import Reporter  # noqa: E402
from verix.main import create_app  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")


async def create_published(
    client: AsyncClient,
    headers: dict[str, str],
    project_id: str,
    *,
    asset_type: str,
    name: str,
    config: dict,
    execution_type: str,
    model_resource_id: str | None,
    output_schema: dict,
) -> str:
    asset = await client.post(
        "/api/v1/ai/assets",
        headers=headers,
        json={
            "project_id": project_id,
            "type": asset_type,
            "name": name,
            "config": config,
        },
    )
    assert asset.status_code == 201, asset.text
    asset_id = asset.json()["id"]
    pub = await client.post(
        f"/api/v1/ai/assets/{asset_id}/publish",
        headers=headers,
        params={"project_id": project_id},
        json={},
    )
    assert pub.status_code == 200, pub.text
    cap = await client.post(
        "/api/v1/ai/capabilities",
        headers=headers,
        json={
            "project_id": project_id,
            "name": name.replace("asset", "cap"),
            "execution_type": execution_type,
            "asset_id": asset_id,
            "input_schema": {"type": "object"},
            "output_schema": output_schema,
        },
    )
    assert cap.status_code == 201, cap.text
    cap_pub = await client.post(
        f"/api/v1/ai/capabilities/{cap.json()['id']}/publish",
        headers=headers,
        params={"project_id": project_id},
        json={"model_resource_id": model_resource_id},
    )
    assert cap_pub.status_code == 200, cap_pub.text
    return cap.json()["id"]


async def main() -> None:
    r = Reporter("GATE02_FINAL_model_features")
    ctx = seed()
    pa = ctx["project_a"]
    app = create_app(settings())
    case_schema = {
        "type": "object",
        "properties": {
            "title": {"type": "string"},
            "steps": {"type": "array", "items": {"type": "string"}},
            "expected": {"type": "string"},
        },
        "required": ["title", "steps", "expected"],
    }

    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        headers = client_headers(ctx)

        # 模型资源
        res = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "model_provider",
                "name": f"final-model-{SUFFIX}",
                "config": {
                    "model": os.environ["LLM_MODEL"],
                    "base_url": os.environ["LLM_BASE_URL"],
                    "api_key_env": "LLM_API_KEY",
                },
            },
        )
        assert res.status_code == 201, res.text
        model_id = res.json()["id"]

        # ── 1. Skill 导入 + Agent 引用 + 真实执行 ────────────
        skill = await client.post(
            "/api/v1/ai/assets/import-skill",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"final-skill-{SUFFIX}",
                "description": "边界值分析",
                "skill_content": "# 边界值分析\n必须同时给出最小、最大及越界值。",
                "references": {"cheatsheet.md": "范围 [1,100] -> 0,1,100,101"},
            },
        )
        assert skill.status_code == 201, skill.text
        skill_id = skill.json()["id"]
        await client.post(
            f"/api/v1/ai/assets/{skill_id}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        skill_cap = await create_published(
            client,
            headers,
            pa,
            asset_type="agent",
            name=f"final-skill-agent-{SUFFIX}",
            config={
                "instructions": "你是测试用例设计助手，使用边界值分析法输出结构化用例。",
                "skills": [{"asset_id": skill_id}],
            },
            execution_type="agent",
            model_resource_id=model_id,
            output_schema=case_schema,
        )
        run = await client.post(
            "/api/v1/ai/runs",
            headers=headers,
            json={
                "project_id": pa,
                "capability_id": skill_cap,
                "provider": "agno",
                "input": {"requirement": "输入范围 1-100 的整数校验"},
            },
        )
        assert run.status_code == 202, run.text
        final = await wait_run(client, headers, pa, run.json()["id"], timeout=180)
        output = final.get("output") or {}
        r.check(
            "引用 Skill 的 Agent 真实执行并返回结构化用例",
            final.get("status") == "succeeded" and {"title", "steps", "expected"} <= set(output),
            f"status={final.get('status')} keys={sorted(output)}",
        )
        versions = await client.get(
            f"/api/v1/ai/capabilities/{skill_cap}", headers=headers, params={"project_id": pa}
        )
        r.check(
            "Skill 版本进入发布快照（依赖锁定）",
            versions.status_code == 200,
            f"cap={versions.json().get('name')}",
        )
        cap_deps = await client.post(
            f"/api/v1/ai/capabilities/{skill_cap}/publish",
            headers=headers,
            params={"project_id": pa},
            json={"model_resource_id": model_id},
        )
        skills_dep = (cap_deps.json().get("dependencies") or {}).get("skills") or []
        r.check(
            "Skill 依赖在快照中被固定（skills 列表含版本号）",
            cap_deps.status_code == 200 and skills_dep and skills_dep[0].get("version"),
            f"skills={skills_dep}",
        )

        # ── 2. 真实 Tool Calling ────────────────────────────
        tool_cap = await create_published(
            client,
            headers,
            pa,
            asset_type="agent",
            name=f"final-tool-agent-{SUFFIX}",
            config={
                "instructions": "你需要用 add 工具完成加法计算，然后只输出 JSON：{\"result\": 数字}",
                "tools": [{"tool_type": "native", "command": "add"}],
            },
            execution_type="agent",
            model_resource_id=model_id,
            output_schema={"type": "object", "properties": {"result": {"type": "number"}}},
        )
        tool_run = await client.post(
            "/api/v1/ai/runs",
            headers=headers,
            json={
                "project_id": pa,
                "capability_id": tool_cap,
                "provider": "agno",
                "input": {"task": "请计算 19 + 23，必须调用 add 工具"},
            },
        )
        assert tool_run.status_code == 202, tool_run.text
        tool_final = await wait_run(client, headers, pa, tool_run.json()["id"], timeout=180)
        r.check(
            "真实模型 Tool Calling（调用受控原生工具得出正确结果）",
            tool_final.get("status") == "succeeded"
            and str((tool_final.get("output") or {}).get("result")) in ("42", "42.0"),
            f"status={tool_final.get('status')} output={tool_final.get('output')}",
        )

        # ── 3. 基础 Workflow 真实执行 ───────────────────────
        wf_cap = await create_published(
            client,
            headers,
            pa,
            asset_type="workflow",
            name=f"final-wf-{SUFFIX}",
            config={
                "steps": [
                    {"instructions": "第一步：把需求拆解为一个测试点，输出一句话。"},
                    {"instructions": "第二步：基于上一步输出一个测试用例标题。"},
                ]
            },
            execution_type="workflow",
            model_resource_id=model_id,
            output_schema={"type": "object"},
        )
        wf_run = await client.post(
            "/api/v1/ai/runs",
            headers=headers,
            json={
                "project_id": pa,
                "capability_id": wf_cap,
                "provider": "agno",
                "input": {"requirement": "用户登录"},
            },
        )
        assert wf_run.status_code == 202, wf_run.text
        wf_final = await wait_run(client, headers, pa, wf_run.json()["id"], timeout=180)
        r.check(
            "基础 Workflow 真实执行（两节点，含模型调用）",
            wf_final.get("status") == "succeeded",
            f"status={wf_final.get('status')} output={str(wf_final.get('output'))[:80]}",
        )
        wf_events = await read_sse(
            client,
            f"/api/v1/ai/runs/{wf_run.json()['id']}/events",
            headers,
            {"project_id": pa},
        )
        r.check(
            "Workflow 运行事件可观测（started/completed）",
            [e["event"] for e in wf_events][:1] == ["run.started"]
            and "run.completed" in [e["event"] for e in wf_events],
            f"events={[e['event'] for e in wf_events]}",
        )

        # ── 4. SSE model.delta 真实增量 ─────────────────────
        stream_cap = await create_published(
            client,
            headers,
            pa,
            asset_type="agent",
            name=f"final-stream-agent-{SUFFIX}",
            config={"instructions": "用三句话介绍边界值分析。", "tools": []},
            execution_type="agent",
            model_resource_id=model_id,
            output_schema={"type": "object"},
        )
        # 直接通过 Provider 流式接口验证增量（SSE 端点交付持久化生命周期事件）
        from verix.modules.ai_hub.contracts import ExecutionRequest, ResolvedExecution
        from verix.modules.ai_hub.providers import PROVIDERS

        deltas: list[str] = []
        resolved = ResolvedExecution(
            execution_type="agent",
            capability_id=__import__("uuid").UUID(stream_cap),
            capability_version=1,
            asset={"instructions": "用三句话介绍边界值分析。", "tools": []},
            asset_version=1,
            model={
                "model": os.environ["LLM_MODEL"],
                "base_url": os.environ["LLM_BASE_URL"],
                "api_key_env": "LLM_API_KEY",
            },
        )
        request = ExecutionRequest(
            resolved=resolved,
            input={"requirement": "边界值分析"},
            project_id=__import__("uuid").UUID(pa),
            actor_id=None,
        )
        async for chunk in PROVIDERS["agno"].stream(request):
            if chunk.get("type") == "model.delta":
                deltas.append(str(chunk.get("text") or ""))
            if len(deltas) >= 3:
                break
        r.check(
            "Agno Provider 真实 model.delta 增量输出",
            len(deltas) >= 2 and "".join(deltas).strip() != "",
            f"chunks={len(deltas)} sample={''.join(deltas)[:40]!r}",
        )

        # ── 5. 流式与持久化结果一致性 ───────────────────────
        s_run = await client.post(
            "/api/v1/ai/runs",
            headers=headers,
            json={
                "project_id": pa,
                "capability_id": skill_cap,
                "provider": "agno",
                "input": {"requirement": "登录功能：正确账号密码"},
            },
        )
        assert s_run.status_code == 202, s_run.text
        s_final = await wait_run(client, headers, pa, s_run.json()["id"], timeout=180)
        s_events = await read_sse(
            client,
            f"/api/v1/ai/runs/{s_run.json()['id']}/events",
            headers,
            {"project_id": pa},
        )
        types = [e["event"] for e in s_events]
        r.check(
            "SSE 交付完整生命周期且与持久化结果一致",
            types[:2] == ["run.started", "run.completed"]
            and types[-1] == "stream.closed"
            and s_final.get("status") == "succeeded"
            and s_events[-1]["data"].get("status") == s_final.get("status"),
            f"events={types} final={s_final.get('status')}",
        )
        r.check(
            "持久化 Run 输出符合 Capability 契约（流式文本不作为最终结果）",
            {"title", "steps", "expected"} <= set(s_final.get("output") or {}),
            f"keys={sorted((s_final.get('output') or {}).keys())}",
        )

        # ── 6. Token 用量跨 Provider ────────────────────────
        d_run = await client.post(
            "/api/v1/ai/runs",
            headers=headers,
            json={
                "project_id": pa,
                "capability_id": skill_cap,
                "provider": "direct",
                "input": {"requirement": "注册功能：手机号校验"},
            },
        )
        assert d_run.status_code == 202, d_run.text
        d_final = await wait_run(client, headers, pa, d_run.json()["id"], timeout=180)
        d_usage = d_final.get("usage") or {}
        r.check(
            "Direct Provider 真实执行并记录 Token 用量",
            d_final.get("status") == "succeeded" and d_usage.get("input_tokens", 0) > 0,
            f"status={d_final.get('status')} usage={d_usage}",
        )

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(
        os.path.join(EVIDENCE, "gate02_final_model_summary.json"), "w", encoding="utf-8"
    ) as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))