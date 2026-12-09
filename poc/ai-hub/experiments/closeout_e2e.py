"""Closeout E2E：人工评价、门禁样本覆盖、证据指纹绑定、五类 Run 一致性。"""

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
from gate02_e2e import SUFFIX, client_headers, seed, settings  # noqa: E402
from pocutil import Reporter  # noqa: E402
from verix.main import create_app  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
SYNC_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"


async def main() -> None:
    r = Reporter("CLOSEOUT_human_review_and_gate_binding")
    ctx = seed()
    grant_builder()
    grant_integration()
    grant_eval()
    engine = create_engine(SYNC_URL)
    with engine.begin() as conn:
        conn.execute(
            text(
                "INSERT INTO identity_role_permissions (role_id, permission_code) "
                "SELECT r.id, 'ai:eval:review' FROM identity_roles r "
                "JOIN identity_user_roles ur ON ur.role_id = r.id "
                "JOIN identity_users u ON u.id = ur.user_id "
                "WHERE u.username LIKE 'g2-admin%' ON CONFLICT DO NOTHING"
            )
        )
    engine.dispose()

    pa = ctx["project_a"]
    app = create_app(settings())

    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        headers = client_headers(ctx)
        model = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "model_provider",
                "name": f"co-model-{SUFFIX}",
                "config": {
                    "model": os.environ["LLM_MODEL"],
                    "base_url": os.environ["LLM_BASE_URL"],
                    "api_key_env": "LLM_API_KEY",
                },
            },
        )
        model_id = model.json()["id"]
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
            client, headers, pa, f"co-asset-{SUFFIX}", model_id, output_schema=schema
        )

        ds = await client.post(
            "/api/v1/ai/eval/datasets",
            headers=headers,
            json={"project_id": pa, "name": f"co-ds-{SUFFIX}"},
        )
        version_id = ds.json()["version_id"]
        await client.post(
            f"/api/v1/ai/eval/dataset-versions/{version_id}/samples",
            headers=headers,
            json={
                "project_id": pa,
                "samples": [
                    {"name": "s1", "input": {"requirement": "登录"}},
                    {"name": "s2", "input": {"requirement": "注册"}},
                ],
            },
        )
        await client.post(
            f"/api/v1/ai/eval/dataset-versions/{version_id}/publish",
            headers=headers,
            params={"project_id": pa},
        )

        rule = await client.post(
            "/api/v1/ai/eval/evaluators",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"co-rule-{SUFFIX}",
                "type": "rule",
                "config": {"rules": [{"type": "required_fields", "fields": ["title", "steps"]}]},
            },
        )
        rule_id = rule.json()["evaluator_id"]
        human = await client.post(
            "/api/v1/ai/eval/evaluators",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"co-human-{SUFFIX}",
                "type": "human",
                "config": {},
            },
        )
        human_id = human.json()["evaluator_id"]

        # ── A. 人工评价完整闭环 ─────────────────────────────
        exp = await client.post(
            "/api/v1/ai/eval/experiments",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"co-human-exp-{SUFFIX}",
                "capability_id": cap,
                "dataset_version_id": version_id,
                "evaluator_ids": [rule_id, human_id],
            },
        )
        exp_id = exp.json()["experiment_id"]
        final = await wait_experiment(client, headers, pa, exp_id, timeout=600)
        results = await client.get(
            f"/api/v1/ai/eval/experiments/{exp_id}/results",
            headers=headers,
            params={"project_id": pa},
        )
        items = results.json()["items"]
        pending = [x for x in items if x["status"] == "pending_human"]
        r.check(
            "Human 评测器产生待人工评价状态（不判失败）",
            final.get("status") == "succeeded" and len(pending) == len(items) and pending,
            f"pending={len(pending)}/{len(items)}",
        )

        # 未授权不能评价
        revoke("ai:eval:review")
        denied = await client.post(
            f"/api/v1/ai/eval/results/{pending[0]['result_id']}/review",
            headers=headers,
            json={"project_id": pa, "verdict": "pass", "score": 9, "reason": "步骤清晰"},
        )
        r.check(
            "无 ai:eval:review 权限不能提交人工评价",
            denied.status_code == 403,
            f"status={denied.status_code}",
        )
        engine = create_engine(SYNC_URL)
        with engine.begin() as conn:
            conn.execute(
                text(
                    "INSERT INTO identity_role_permissions (role_id, permission_code) "
                    "SELECT r.id, 'ai:eval:review' FROM identity_roles r "
                    "JOIN identity_user_roles ur ON ur.role_id = r.id "
                    "JOIN identity_users u ON u.id = ur.user_id "
                    "WHERE u.username LIKE 'g2-admin%' ON CONFLICT DO NOTHING"
                )
            )
        engine.dispose()

        approved = await client.post(
            f"/api/v1/ai/eval/results/{pending[0]['result_id']}/review",
            headers=headers,
            json={"project_id": pa, "verdict": "pass", "score": 9, "reason": "步骤清晰"},
        )
        r.check(
            "人工评价提交成功并落库（reviewed_by/reason）",
            approved.status_code == 200
            and approved.json()["status"] == "passed"
            and approved.json()["reviewed_by"],
            f"status={approved.json().get('status')}",
        )
        dup = await client.post(
            f"/api/v1/ai/eval/results/{pending[0]['result_id']}/review",
            headers=headers,
            json={"project_id": pa, "verdict": "pass", "score": 9},
        )
        r.check(
            "非 pending_human 状态不能重复评价",
            dup.status_code == 422,
            f"status={dup.status_code}",
        )

        if len(pending) > 1:
            rejected = await client.post(
                f"/api/v1/ai/eval/results/{pending[1]['result_id']}/review",
                headers=headers,
                json={"project_id": pa, "verdict": "fail", "score": 2, "reason": "缺预期结果"},
            )
            r.check(
                "人工不通过转换为 quality_failed",
                rejected.status_code == 200
                and rejected.json()["status"] == "quality_failed",
                f"status={rejected.json().get('status')}",
            )

        exp_after = await client.get(
            f"/api/v1/ai/eval/experiments/{exp_id}", headers=headers, params={"project_id": pa}
        )
        summary = exp_after.json().get("summary") or {}
        r.check(
            "人工评价后实验汇总被重新聚合（口径一致）",
            summary.get("executed") == len(items)
            and summary.get("pass_rate") is not None
            and summary.get("human_reviewed", 0) >= 1,
            f"executed={summary.get('executed')} rate={summary.get('pass_rate')} reviewed={summary.get('human_reviewed')}",
        )

        # ── B. 门禁不会因部分样本错误通过 ───────────────────
        gate_policy = await client.put(
            "/api/v1/ai/eval/quality-policies",
            headers=headers,
            json={
                "project_id": pa,
                "capability_id": cap,
                "enabled": True,
                "min_pass_rate": 0,
                "required_evaluators": [rule_id],
            },
        )
        r.check(
            "可配置 0% 门槛用于验证覆盖度校验",
            gate_policy.status_code == 200,
            f"min={gate_policy.json().get('min_pass_rate')}",
        )

        # 篡改实验汇总模拟「只执行部分样本」
        engine = create_engine(SYNC_URL)
        with engine.begin() as conn:
            conn.execute(
                text(
                    "UPDATE ai_eval_experiments SET summary = jsonb_set(summary, '{not_run}', '1') "
                    "WHERE id = :i"
                ),
                {"i": exp_id},
            )
        engine.dispose()
        partial_check = await client.post(
            "/api/v1/ai/eval/quality-checks",
            headers=headers,
            json={"project_id": pa, "capability_id": cap, "experiment_id": exp_id},
        )
        r.check(
            "存在未执行样本时门禁拒绝（incomplete_coverage）",
            partial_check.status_code == 200
            and partial_check.json()["passed"] is False
            and "incomplete_coverage" in partial_check.json()["reason"],
            f"reason={partial_check.json().get('reason')}",
        )

        engine = create_engine(SYNC_URL)
        with engine.begin() as conn:
            conn.execute(
                text(
                    "UPDATE ai_eval_experiments SET summary = jsonb_set(summary, '{not_run}', '0') "
                    "WHERE id = :i"
                ),
                {"i": exp_id},
            )
        engine.dispose()

        # ── C. 证据绑定模型配置 ─────────────────────────────
        second_model = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "model_provider",
                "name": f"co-model-2-{SUFFIX}",
                "config": {
                    "model": os.environ["LLM_MODEL"],
                    "base_url": os.environ["LLM_BASE_URL"],
                    "api_key_env": "LLM_API_KEY",
                },
            },
        )
        second_model_id = second_model.json()["id"]
        ok_check = await client.post(
            "/api/v1/ai/eval/quality-checks",
            headers=headers,
            json={
                "project_id": pa,
                "capability_id": cap,
                "experiment_id": exp_id,
                "model_resource_id": model_id,
            },
        )
        r.check(
            "质量检查记录模型配置指纹",
            ok_check.status_code == 200
            and "fingerprint" in (ok_check.json().get("details") or {}),
            f"passed={ok_check.json().get('passed')}",
        )
        if ok_check.json().get("passed"):
            wrong_model = await client.post(
                f"/api/v1/ai/capabilities/{cap}/publish",
                headers=headers,
                params={"project_id": pa},
                json={"model_resource_id": second_model_id},
            )
            r.check(
                "使用未评测的模型配置发布被拒绝（证据不匹配）",
                wrong_model.status_code == 422,
                f"status={wrong_model.status_code}",
            )
            right_model = await client.post(
                f"/api/v1/ai/capabilities/{cap}/publish",
                headers=headers,
                params={"project_id": pa},
                json={"model_resource_id": model_id},
            )
            r.check(
                "模型配置匹配时允许发布",
                right_model.status_code == 200,
                f"status={right_model.status_code}",
            )
        else:
            r.check("使用未评测的模型配置发布被拒绝（证据不匹配）", False, "check not passed")

        # ── D. 五类 Run 语义一致（同一状态机） ──────────────
        engine = create_engine(SYNC_URL)
        with engine.connect() as conn:
            statuses = {
                row[0]
                for row in conn.execute(
                    text("SELECT DISTINCT status FROM ai_runs WHERE project_id = :p"),
                    {"p": pa},
                )
            }
            builder_statuses = {
                row[0]
                for row in conn.execute(
                    text("SELECT DISTINCT status FROM ai_builder_runs WHERE project_id = :p"),
                    {"p": pa},
                )
            }
        engine.dispose()
        r.check(
            "普通/Debug/Business/Evaluation Run 共用 ai_runs 状态机",
            statuses <= {"queued", "running", "succeeded", "failed", "cancel_requested", "cancelled"},
            f"statuses={sorted(statuses)}",
        )
        r.check(
            "Builder Run 状态枚举与 Run 语义一致（独立表但同名状态）",
            builder_statuses <= {"queued", "running", "succeeded", "failed", "cancel_requested", "cancelled"},
            f"builder={sorted(builder_statuses)}",
        )

        stats = await client.get(
            "/api/v1/ai/eval/stats", headers=headers, params={"project_id": pa, "window": "7d"}
        )
        sbody = stats.json()
        r.check(
            "统计同时覆盖普通 Run 与 Builder Run",
            sbody["runs"]["total"] > 0 and "builder_runs" in sbody,
            f"runs={sbody['runs']['total']} builder={sbody['builder_runs']['total']}",
        )

        # ── E. 正式环境不加载 Fixture ───────────────────────
        adapters = await client.get("/api/v1/ai/integration/adapters", headers=headers)
        savers = adapters.json()["savers"]
        r.check(
            "正式运行未注册任何测试夹具适配器",
            all(v.get("test_fixture") is False for v in savers.values())
            and "test.integration.echo" not in savers,
            f"savers={sorted(savers)}",
        )

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "closeout_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))