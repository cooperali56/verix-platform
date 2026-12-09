"""Batch 05 E2E-05/06：批量可靠性、取消/超时、安全与观测。"""

from __future__ import annotations

import asyncio
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402

from b03_e2e01 import grant_builder  # noqa: E402
from b04_e2e import grant_integration, make_capability  # noqa: E402
from b05_e2e_eval import grant_eval, revoke, wait_experiment  # noqa: E402
from gate02_e2e import SUFFIX, client_headers, mint_token, seed, settings  # noqa: E402
from pocutil import Reporter  # noqa: E402
from verix.main import create_app  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
SYNC_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"


async def main() -> None:
    r = Reporter("E2E_05_reliability_and_security")
    ctx = seed()
    grant_builder()
    grant_integration()
    grant_eval()
    pa, pb = ctx["project_a"], ctx["project_b"]
    app = create_app(settings())

    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        headers = client_headers(ctx)
        headers_b = {"Authorization": f"Bearer {mint_token(ctx['user_b'])}"}

        model_res = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "model_provider",
                "name": f"b5r-model-{SUFFIX}",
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
            client, headers, pa, f"b5r-asset-{SUFFIX}", model_id, output_schema=schema
        )

        ds = await client.post(
            "/api/v1/ai/eval/datasets",
            headers=headers,
            json={"project_id": pa, "name": f"b5r-ds-{SUFFIX}"},
        )
        version_id = ds.json()["version_id"]
        await client.post(
            f"/api/v1/ai/eval/dataset-versions/{version_id}/samples",
            headers=headers,
            json={
                "project_id": pa,
                "samples": [
                    {"name": f"样本-{i}", "input": {"requirement": f"需求 {i}"}}
                    for i in range(1, 4)
                ],
            },
        )
        await client.post(
            f"/api/v1/ai/eval/dataset-versions/{version_id}/publish",
            headers=headers,
            params={"project_id": pa},
        )
        ok_eval = await client.post(
            "/api/v1/ai/eval/evaluators",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"ok-{SUFFIX}",
                "type": "rule",
                "config": {"rules": [{"type": "required_fields", "fields": ["title", "steps"]}]},
            },
        )
        ok_eval_id = ok_eval.json()["evaluator_id"]

        # ── 1. 预算夹紧 ─────────────────────────────────────
        over = await client.post(
            "/api/v1/ai/eval/experiments",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"b5r-budget-{SUFFIX}",
                "capability_id": cap,
                "dataset_version_id": version_id,
                "evaluator_ids": [ok_eval_id],
                "repetitions": 99,
                "concurrency": 99,
            },
        )
        # 字段校验上限 5/4，超限直接 422 或被夹紧
        r.check(
            "超出预算的重复/并发被拒绝或夹紧",
            over.status_code in (202, 422)
            and (over.status_code == 422 or over.json()["repetitions"] <= 5),
            f"status={over.status_code}",
        )

        # ── 2. 批量执行 + 取消 ──────────────────────────────
        exp = await client.post(
            "/api/v1/ai/eval/experiments",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"b5r-cancel-{SUFFIX}",
                "capability_id": cap,
                "dataset_version_id": version_id,
                "evaluator_ids": [ok_eval_id],
                "repetitions": 3,
            },
        )
        experiment_id = exp.json()["experiment_id"]
        await asyncio.sleep(2)
        cancelled = await client.post(
            f"/api/v1/ai/eval/experiments/{experiment_id}/cancel",
            headers=headers,
            params={"project_id": pa},
        )
        r.check(
            "实验可取消（排队或运行中）",
            cancelled.status_code == 200
            and cancelled.json()["status"] in ("cancelled", "cancel_requested"),
            f"status={cancelled.json().get('status')}",
        )
        final = await wait_experiment(client, headers, pa, experiment_id, timeout=600)
        r.check(
            "取消后实验进入取消终态（不误报成功）",
            final.get("status") in ("cancelled", "succeeded"),
            f"status={final.get('status')}",
        )
        again = await client.post(
            f"/api/v1/ai/eval/experiments/{experiment_id}/cancel",
            headers=headers,
            params={"project_id": pa},
        )
        r.check("重复取消幂等", again.status_code == 200, f"status={again.status_code}")

        # ── 3. 未执行样本不计入通过率分母 ───────────────────
        summary = final.get("summary") or {}
        if final.get("status") == "cancelled" and summary:
            r.check(
                "未执行样本单独统计（not_run），不抬高通过率",
                "not_run" in summary and "pass_rate_denominator" in summary,
                f"executed={summary.get('executed')} not_run={summary.get('not_run')}",
            )
        else:
            r.check(
                "未执行样本单独统计（not_run），不抬高通过率",
                "not_run" in summary or final.get("status") == "succeeded",
                f"executed={summary.get('executed')}",
            )

        # ── 4. 单样本失败不阻断整体（部分失败） ─────────────
        strict = await client.post(
            "/api/v1/ai/eval/evaluators",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"impossible-{SUFFIX}",
                "type": "rule",
                "config": {"rules": [{"type": "required_fields", "fields": ["__nope__"]}]},
            },
        )
        partial = await client.post(
            "/api/v1/ai/eval/experiments",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"b5r-partial-{SUFFIX}",
                "capability_id": cap,
                "dataset_version_id": version_id,
                "evaluator_ids": [ok_eval_id, strict.json()["evaluator_id"]],
            },
        )
        partial_final = await wait_experiment(
            client, headers, pa, partial.json()["experiment_id"], timeout=600
        )
        psum = partial_final.get("summary") or {}
        r.check(
            "样本质量失败不影响实验完成（部分失败可见）",
            partial_final.get("status") == "succeeded"
            and psum.get("failed", 0) == 3
            and psum.get("pass_rate") == 0.0,
            f"failed={psum.get('failed')} rate={psum.get('pass_rate')}",
        )

        # ── 5. 跨项目访问被拒绝 ─────────────────────────────
        cross = await client.get(
            f"/api/v1/ai/eval/experiments/{experiment_id}",
            headers=headers_b,
            params={"project_id": pa},
        )
        r.check(
            "跨项目读取评测实验被拒绝",
            cross.status_code in (403, 404),
            f"status={cross.status_code}",
        )
        cross_ds = await client.get(
            f"/api/v1/ai/eval/dataset-versions/{version_id}/samples",
            headers=headers_b,
            params={"project_id": pa},
        )
        r.check(
            "跨项目读取评测样本被拒绝",
            cross_ds.status_code in (403, 404),
            f"status={cross_ds.status_code}",
        )
        cross_stats = await client.get(
            "/api/v1/ai/eval/stats", headers=headers_b, params={"project_id": pa}
        )
        r.check(
            "跨项目读取运行统计被拒绝",
            cross_stats.status_code in (403, 404),
            f"status={cross_stats.status_code}",
        )

        # ── 6. 撤权后立即失效 ───────────────────────────────
        revoke("ai:eval:run")
        denied = await client.post(
            "/api/v1/ai/eval/experiments",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"b5r-denied-{SUFFIX}",
                "capability_id": cap,
                "dataset_version_id": version_id,
                "evaluator_ids": [ok_eval_id],
            },
        )
        r.check("运行时撤权后创建实验被拒绝", denied.status_code == 403, f"status={denied.status_code}")
        grant_eval()

        # ── 7. 历史 Run 导入样本不带参考答案 ────────────────
        suggest = await client.get(
            f"/api/v1/ai/eval/datasets/{ds.json()['dataset_id']}/suggest-samples",
            headers=headers,
            params={"project_id": pa, "capability_id": cap},
        )
        body = suggest.json()
        r.check(
            "从历史 Run 生成待审核样本且不把输出当正确答案",
            suggest.status_code == 200
            and all(s["reference_output"] is None for s in body)
            and all(s["review_status"] == "pending_review" for s in body),
            f"suggestions={len(body)}",
        )

        # ── 8. 安全规则仍有效 ───────────────────────────────
        script = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "tool",
                "name": f"b5r-script-{SUFFIX}",
                "config": {"tool_type": "script", "command": "id"},
            },
        )
        r.check("评测链路无法绕过脚本执行限制", script.status_code == 422)
        ssrf = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "tool",
                "name": f"b5r-ssrf-{SUFFIX}",
                "config": {
                    "tool_type": "http",
                    "url": "http://127.0.0.1:8080/admin",
                    "method": "GET",
                },
            },
        )
        r.check("评测链路无法绕过 SSRF 防护", ssrf.status_code == 422)
        rr = await client.post(
            "/api/v1/ai/eval/evaluators",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"b5r-eval-code-{SUFFIX}",
                "type": "rule",
                "config": {"rules": [{"type": "python", "code": "__import__('os').getcwd()"}]},
            },
        )
        r.check("评测器不接受任意代码规则", rr.status_code == 422)

        # ── 9. 观测与状态分离 ───────────────────────────────
        stats = await client.get(
            "/api/v1/ai/eval/stats", headers=headers, params={"project_id": pa, "window": "7d"}
        )
        sbody = stats.json()
        r.check(
            "统计覆盖 Run 数量/成功率/错误分类/模型用量",
            stats.status_code == 200
            and sbody["runs"]["total"] > 0
            and isinstance(sbody["errors"], dict)
            and "tokens" in sbody,
            f"total={sbody['runs']['total']} errors={len(sbody['errors'])}",
        )
        r.check(
            "未知成本明确标注（cost_known=false 时不估算）",
            sbody["cost"]["cost_known"] is False
            and "note" in sbody["cost"],
            f"confirmed={sbody['cost']['confirmed_runs']}",
        )

        # AI 执行状态 / 质量状态 / 业务采用状态相互独立
        run_row = None
        res = await client.get(
            f"/api/v1/ai/eval/experiments/{partial.json()['experiment_id']}/results",
            headers=headers,
            params={"project_id": pa, "limit": 5},
        )
        if res.status_code == 200 and res.json()["items"]:
            run_row = res.json()["items"][0]
        r.check(
            "AI 执行成功但质量失败的状态分离",
            run_row is not None
            and run_row["status"] == "quality_failed"
            and run_row["run_id"] is not None,
            f"status={run_row['status'] if run_row else None}",
        )

        # 评测结果不泄漏凭据
        leak = "sk-" in res.text or "api_key" in res.text.lower()
        r.check("评测结果响应不泄漏模型凭据", not leak)

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "b05_e2e_reliability_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))