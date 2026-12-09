"""Batch 05 E2E-04：Builder 基于真实评测证据优化草稿。"""

from __future__ import annotations

import asyncio
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from httpx import ASGITransport, AsyncClient  # noqa: E402

from b03_e2e01 import grant_builder, wait_builder_run  # noqa: E402
from b04_e2e import grant_integration, make_capability  # noqa: E402
from b05_e2e_eval import grant_eval, wait_experiment  # noqa: E402
from gate02_e2e import SUFFIX, client_headers, seed, settings  # noqa: E402
from pocutil import Reporter  # noqa: E402
from verix.main import create_app  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")


async def main() -> None:
    r = Reporter("E2E_05_builder_optimization")
    ctx = seed()
    grant_builder()
    grant_integration()
    grant_eval()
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
                "name": f"b5o-model-{SUFFIX}",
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
            client, headers, pa, f"b5o-asset-{SUFFIX}", model_id, output_schema=schema
        )

        # 真实评测：用严格规则制造失败样本
        ds = await client.post(
            "/api/v1/ai/eval/datasets",
            headers=headers,
            json={"project_id": pa, "name": f"b5o-ds-{SUFFIX}"},
        )
        version_id = ds.json()["version_id"]
        await client.post(
            f"/api/v1/ai/eval/dataset-versions/{version_id}/samples",
            headers=headers,
            json={
                "project_id": pa,
                "samples": [
                    {
                        "name": "严格-优先级必填",
                        "input": {"requirement": "登录成功后跳转"},
                        "reference_output": {"title": "登录"},
                    }
                ],
            },
        )
        await client.post(
            f"/api/v1/ai/eval/dataset-versions/{version_id}/publish",
            headers=headers,
            params={"project_id": pa},
        )
        strict = await client.post(
            "/api/v1/ai/eval/evaluators",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"strict-{SUFFIX}",
                "type": "rule",
                "config": {
                    "rules": [
                        {
                            "type": "required_fields",
                            "fields": ["title", "steps", "expected", "test_data"],
                        },
                    ]
                },
            },
        )
        strict_id = strict.json()["evaluator_id"]
        exp = await client.post(
            "/api/v1/ai/eval/experiments",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"b5o-exp-{SUFFIX}",
                "capability_id": cap,
                "dataset_version_id": version_id,
                "evaluator_ids": [strict_id],
            },
        )
        experiment_id = exp.json()["experiment_id"]
        final = await wait_experiment(client, headers, pa, experiment_id, timeout=600)
        results = await client.get(
            f"/api/v1/ai/eval/experiments/{experiment_id}/results",
            headers=headers,
            params={"project_id": pa},
        )
        items = results.json()["items"]
        r.check(
            "真实评测产生失败样本及依据",
            final.get("status") == "succeeded"
            and items
            and items[0]["status"] != "passed"
            and items[0]["reasons"],
            f"status={items[0]['status'] if items else None} reason={(items[0]['reasons'] if items else [])[:1]}",
        )
        failed_sample = items[0] if items else {}

        # 工作空间与证据
        ws = await client.post(
            "/api/v1/ai/builder/workspaces",
            headers=headers,
            json={"project_id": pa, "name": f"b5o-ws-{SUFFIX}"},
        )
        workspace_id = ws.json()["workspace_id"]
        attached = await client.post(
            f"/api/v1/ai/builder/workspaces/{workspace_id}/evidence",
            headers=headers,
            json={
                "project_id": pa,
                "experiment_id": experiment_id,
                "sample_id": failed_sample.get("sample_id"),
                "run_id": failed_sample.get("run_id"),
                "result_status": failed_sample.get("status"),
                "reason": "；".join(
                    str(item.get("reason"))
                    for item in (failed_sample.get("reasons") or [])[:3]
                ),
            },
        )
        r.check(
            "将真实评测失败证据带入 Builder 工作空间",
            attached.status_code == 201 and attached.json()["attached"] is True,
            f"status={attached.status_code}",
        )

        messages = await client.get(
            f"/api/v1/ai/builder/workspaces/{workspace_id}/messages",
            headers=headers,
            params={"project_id": pa},
        )
        evidence_msgs = [
            m
            for m in messages.json()
            if (m.get("metadata") or {}).get("evidence", {}).get("experiment_id") == experiment_id
        ]
        r.check(
            "证据以会话消息形式持久化（含 experiment/sample/run）",
            len(evidence_msgs) == 1,
            f"messages={len(messages.json())}",
        )

        # Builder 基于证据修改草稿
        build = await client.post(
            f"/api/v1/ai/builder/workspaces/{workspace_id}/messages",
            headers=headers,
            params={"project_id": pa},
            json={
                "message": (
                    "评测证据显示该 Agent 输出缺少 test_data 字段。"
                    f"请在 workspace 中新建一个 Agent 草稿，名称 b5o-fixed-{SUFFIX}，"
                    "指令明确要求输出 title/steps/expected/test_data 四字段，"
                    "并创建 Capability 草稿（execution_type=agent，输出契约含四个字段："
                    "test_data 为字符串，说明需要的测试数据）。"
                    "只做草稿，不要发布，不要修改任何评测规则。"
                )
            },
        )
        assert build.status_code == 202, build.text
        run_final = await wait_builder_run(client, headers, pa, build.json()["run_id"], timeout=420)
        r.check(
            "Builder 基于证据执行真实优化 run",
            run_final.get("status") == "succeeded",
            f"status={run_final.get('status')} err={run_final.get('error_code')}",
        )

        assets = await client.get(
            f"/api/v1/ai/builder/workspaces/{workspace_id}/assets",
            headers=headers,
            params={"project_id": pa},
        )
        created = assets.json()
        r.check(
            "Builder 实际创建优化后的资产草稿",
            any(a["type"] == "agent" for a in created),
            f"assets={[(a['type'], a['name']) for a in created]}",
        )

        # 不污染正式版本、不自动发布、不改评测规则
        planner = await client.get(
            f"/api/v1/ai/builder/workspaces/{workspace_id}/plans",
            headers=headers,
            params={"project_id": pa},
        )
        plans = planner.json()
        r.check(
            "Builder 生成发布计划但不自动发布",
            all(p["status"] in ("ready", "stale") for p in plans),
            f"plans={len(plans)}",
        )

        evaluators_now = await client.get(
            "/api/v1/ai/eval/evaluators", headers=headers, params={"project_id": pa}
        )
        strict_now = [e for e in evaluators_now.json() if e["evaluator_id"] == strict_id]
        r.check(
            "Builder 未修改评测器配置（质量标准不变）",
            strict_now and strict_now[0]["version"] == 1,
            f"version={strict_now[0]['version'] if strict_now else None}",
        )

        cap_now = await client.get(
            f"/api/v1/ai/capabilities/{cap}", headers=headers, params={"project_id": pa}
        )
        r.check(
            "原正式 Capability 版本未被 Builder 覆盖",
            cap_now.status_code == 200 and cap_now.json()["status"] == "published",
            f"status={cap_now.json().get('status')}",
        )

        # 回归评测：对优化后的 Capability 再评测（如实记录结果）
        # 通过工作空间发布计划定位 Builder 新建的 Capability（无列表端点）
        created_caps = []
        if plans:
            detail = await client.get(
                f"/api/v1/ai/capabilities/{plans[0]['capability_id']}",
                headers=headers,
                params={"project_id": pa},
            )
            if detail.status_code == 200:
                created_caps = [detail.json()]
        if created_caps:
            new_cap = created_caps[0]["id"]
            pub_asset = created_caps[0].get("asset_id")
            if pub_asset:
                await client.post(
                    f"/api/v1/ai/assets/{pub_asset}/publish",
                    headers=headers,
                    params={"project_id": pa},
                    json={},
                )
                await client.post(
                    f"/api/v1/ai/capabilities/{new_cap}/publish",
                    headers=headers,
                    params={"project_id": pa},
                    json={"model_resource_id": model_id},
                )
            regress = await client.post(
                "/api/v1/ai/eval/experiments",
                headers=headers,
                json={
                    "project_id": pa,
                    "name": f"b5o-regress-{SUFFIX}",
                    "capability_id": new_cap,
                    "dataset_version_id": version_id,
                    "evaluator_ids": [strict_id],
                },
            )
            if regress.status_code == 202:
                reg_final = await wait_experiment(
                    client, headers, pa, regress.json()["experiment_id"], timeout=600
                )
                rate = (reg_final.get("summary") or {}).get("pass_rate")
                r.check(
                    "对优化版本执行回归评测并如实记录",
                    reg_final.get("status") == "succeeded" and rate is not None,
                    f"status={reg_final.get('status')} pass_rate={rate}",
                )
            else:
                r.check("对优化版本执行回归评测并如实记录", False, regress.text[:80])
        else:
            r.check(
                "对优化版本执行回归评测并如实记录",
                False,
                "no builder capability found via plans",
            )

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "b05_e2e_builder_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))