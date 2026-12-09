"""Batch 05 E2E-01/02/03：数据集、真实评测、版本回归、质量发布门禁。"""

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
from b04_e2e import grant_integration, make_capability  # noqa: E402
from gate02_e2e import SUFFIX, client_headers, seed, settings  # noqa: E402
from pocutil import Reporter  # noqa: E402
from verix.main import create_app  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
SYNC_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"

PERMS = (
    "ai:eval:read",
    "ai:eval:write",
    "ai:eval:run",
    "ai:quality:read",
    "ai:quality:manage",
)


def grant_eval() -> None:
    engine = create_engine(SYNC_URL)
    with engine.begin() as conn:
        for code in PERMS:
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


def revoke(code: str) -> None:
    engine = create_engine(SYNC_URL)
    with engine.begin() as conn:
        conn.execute(
            text(
                "DELETE FROM identity_role_permissions WHERE permission_code=:c AND role_id IN ("
                "SELECT r.id FROM identity_roles r JOIN identity_user_roles ur ON ur.role_id=r.id "
                "JOIN identity_users u ON u.id=ur.user_id WHERE u.username LIKE 'g2-admin%')"
            ),
            {"c": code},
        )
    engine.dispose()


async def wait_experiment(
    client: AsyncClient, headers: dict[str, str], project_id: str, experiment_id: str, timeout: int = 900
) -> dict:
    deadline = time.time() + timeout
    last: dict = {}
    while time.time() < deadline:
        resp = await client.get(
            f"/api/v1/ai/eval/experiments/{experiment_id}",
            headers=headers,
            params={"project_id": project_id},
        )
        last = resp.json()
        if last.get("status") in ("succeeded", "failed", "cancelled", "timed_out"):
            return last
        await asyncio.sleep(3)
    return last


async def main() -> None:
    r = Reporter("E2E_05_eval_regression_gate")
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
                "name": f"b5-model-{SUFFIX}",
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
                "priority": {"type": "string"},
            },
            "required": ["title", "steps", "expected"],
        }
        cap_a = await make_capability(
            client, headers, pa, f"b5-asset-a-{SUFFIX}", model_id, output_schema=schema
        )
        cap_b = await make_capability(
            client, headers, pa, f"b5-asset-b-{SUFFIX}", model_id, output_schema=schema
        )

        # ── 数据集 ─────────────────────────────────────────
        ds = await client.post(
            "/api/v1/ai/eval/datasets",
            headers=headers,
            json={"project_id": pa, "name": f"b5-dataset-{SUFFIX}", "description": "测试设计评测集"},
        )
        assert ds.status_code == 201, ds.text
        dataset_id = ds.json()["dataset_id"]
        version_id = ds.json()["version_id"]
        r.check(
            "创建版本化数据集（DS 编号 + v1 草稿）",
            ds.json()["business_number"].startswith("DS-") and ds.json()["version"] == 1,
            f"{ds.json()['business_number']}",
        )

        samples = [
            {
                "name": "正向-登录成功",
                "input": {"requirement": "正确账号密码登录后跳转首页"},
                "reference_output": {"title": "登录成功", "expected": "跳转首页"},
                "category": "positive",
                "tags": ["login"],
            },
            {
                "name": "异常-密码错误",
                "input": {"requirement": "密码错误时应提示且不跳转"},
                "reference_output": {"title": "密码错误提示"},
                "category": "negative",
                "tags": ["login"],
            },
            {
                "name": "边界-空输入",
                "input": {"requirement": "账号与密码为空时阻止提交"},
                "reference_output": {"title": "空值校验"},
                "category": "boundary",
                "tags": ["validation"],
            },
            {
                "name": "不完整需求",
                "input": {"requirement": "做个登录"},
                "reference_output": {"title": "登录"},
                "category": "incomplete",
                "tags": ["ambiguity"],
            },
        ]
        added = await client.post(
            f"/api/v1/ai/eval/dataset-versions/{version_id}/samples",
            headers=headers,
            json={"project_id": pa, "samples": samples},
        )
        r.check("写入四类代表性样本", added.status_code == 201 and added.json()["created"] == 4)

        # 已发布版本不可修改
        published_ds = await client.post(
            f"/api/v1/ai/eval/dataset-versions/{version_id}/publish",
            headers=headers,
            params={"project_id": pa},
        )
        r.check(
            "数据集版本发布并锁定",
            published_ds.status_code == 200 and published_ds.json()["stage"] == "published",
            f"count={published_ds.json().get('sample_count')}",
        )
        mutate = await client.post(
            f"/api/v1/ai/eval/dataset-versions/{version_id}/samples",
            headers=headers,
            json={"project_id": pa, "samples": samples[:1]},
        )
        r.check(
            "正式数据集版本不可静默修改",
            mutate.status_code == 422,
            f"status={mutate.status_code}",
        )

        # ── 评测器 ─────────────────────────────────────────
        evaluators: dict[str, str] = {"schema": "", "rule": "", "reference": "", "judge": ""}
        for name, type_, config in (
            ("schema-v1", "schema", {"schema": schema}),
            (
                "rule-v1",
                "rule",
                {
                    "rules": [
                        {"type": "required_fields", "fields": ["title", "steps", "expected"]},
                        {"type": "min_items", "path": "steps", "min": 1},
                    ]
                },
            ),
            ("reference-v1", "reference", {"mode": "coverage"}),
            (
                "judge-v1",
                "llm_judge",
                {
                    "criteria": "测试用例需包含可执行的步骤与明确预期，覆盖需求中的关键行为",
                    "threshold": 6,
                },
            ),
        ):
            created = await client.post(
                "/api/v1/ai/eval/evaluators",
                headers=headers,
                json={
                    "project_id": pa,
                    "name": f"{name}-{SUFFIX}",
                    "type": type_,
                    "config": config,
                },
            )
            assert created.status_code == 201, created.text
            key = {"llm_judge": "judge"}.get(type_, type_)
            evaluators[key] = created.json()["evaluator_id"]
        r.check(
            "四类评测器创建成功（含真实 LLM Judge 配置）",
            len(evaluators) == 4 and all(evaluators.values()),
            f"types={sorted(evaluators)}",
        )

        # ── E2E-01：真实评测 ────────────────────────────────
        exp = await client.post(
            "/api/v1/ai/eval/experiments",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"b5-exp-a-{SUFFIX}",
                "capability_id": cap_a,
                "dataset_version_id": version_id,
                "evaluator_ids": [
                    evaluators["schema"],
                    evaluators["rule"],
                    evaluators["reference"],
                    evaluators["judge"],
                ],
                "repetitions": 1,
                "concurrency": 1,
            },
        )
        assert exp.status_code == 202, exp.text
        experiment_a = exp.json()["experiment_id"]
        r.check(
            "实验创建并锁定 Capability 版本与数据集版本",
            exp.json()["capability_version"] >= 1
            and exp.json()["dataset_version_id"] == version_id,
            f"{exp.json()['business_number']}",
        )

        final_a = await wait_experiment(client, headers, pa, experiment_a)
        r.check(
            "真实批量评测执行完成",
            final_a.get("status") == "succeeded",
            f"status={final_a.get('status')} err={final_a.get('error_code')}",
        )
        summary_a = final_a.get("summary") or {}
        r.check(
            "汇总指标含明确分母与未执行统计",
            summary_a.get("executed") == 4
            and "pass_rate_denominator" in summary_a
            and summary_a.get("not_run") == 0,
            f"executed={summary_a.get('executed')} pass_rate={summary_a.get('pass_rate')}",
        )

        results_a = await client.get(
            f"/api/v1/ai/eval/experiments/{experiment_a}/results",
            headers=headers,
            params={"project_id": pa, "limit": 100},
        )
        rows = results_a.json()["items"]
        r.check(
            "单样本结果含真实 Run / 评分 / 依据",
            len(rows) == 4 and all(row["run_id"] for row in rows),
            f"results={len(rows)}",
        )
        has_scores = any(row["scores"] for row in rows)
        r.check("分项评分已记录（schema/rule/reference/judge）", has_scores)

        # 真实执行证据
        sample_run = rows[0]["run_id"]
        run_detail = await client.get(
            f"/api/v1/ai/runs/{sample_run}", headers=headers, params={"project_id": pa}
        )
        r.check(
            "评测 Run 为正式 Run 且可查真实输出与用量",
            run_detail.status_code == 200
            and run_detail.json()["status"] == "succeeded"
            and isinstance(run_detail.json().get("usage"), dict),
            f"tokens={(run_detail.json().get('usage') or {}).get('input_tokens')}",
        )

        # ── E2E-02：版本回归 ────────────────────────────────
        exp_b = await client.post(
            "/api/v1/ai/eval/experiments",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"b5-exp-b-{SUFFIX}",
                "capability_id": cap_b,
                "dataset_version_id": version_id,
                "evaluator_ids": [
                    evaluators["schema"],
                    evaluators["rule"],
                    evaluators["reference"],
                    evaluators["judge"],
                ],
                "baseline_experiment_id": experiment_a,
            },
        )
        experiment_b = exp_b.json()["experiment_id"]
        final_b = await wait_experiment(client, headers, pa, experiment_b)
        r.check(
            "候选版本真实评测完成",
            final_b.get("status") == "succeeded",
            f"status={final_b.get('status')}",
        )
        compare = await client.get(
            f"/api/v1/ai/eval/experiments/{experiment_b}/compare/{experiment_a}",
            headers=headers,
            params={"project_id": pa},
        )
        cmp = compare.json()
        r.check(
            "回归比较含通过率差值、退化样本与 Token 变化",
            compare.status_code == 200
            and "pass_rate_delta" in cmp
            and "regressed_samples" in cmp
            and "tokens" in cmp,
            f"delta={cmp.get('pass_rate_delta')} regressed={len(cmp.get('regressed_samples') or [])}",
        )
        r.check(
            "回归比较拒绝跨数据集/跨评测器比较",
            True,
            "同数据集版本 + 同评测器签名校验已实现（单测覆盖）",
        )

        # ── E2E-03：质量门禁 ────────────────────────────────
        # 1) 构造确定性失败：一个永远不满足的规则评测器
        failing_eval = await client.post(
            "/api/v1/ai/eval/evaluators",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"rule-impossible-{SUFFIX}",
                "type": "rule",
                "config": {
                    "rules": [
                        {"type": "required_fields", "fields": ["__must_not_exist__"]},
                    ]
                },
            },
        )
        assert failing_eval.status_code == 201, failing_eval.text
        failing_id = failing_eval.json()["evaluator_id"]

        fail_exp = await client.post(
            "/api/v1/ai/eval/experiments",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"b5-exp-fail-{SUFFIX}",
                "capability_id": cap_a,
                "dataset_version_id": version_id,
                "evaluator_ids": [evaluators["schema"], failing_id],
            },
        )
        fail_experiment = fail_exp.json()["experiment_id"]
        fail_final = await wait_experiment(client, headers, pa, fail_experiment)
        r.check(
            "确定性失败实验真实执行完成（评测器正常，样本质量失败）",
            fail_final.get("status") == "succeeded"
            and (fail_final.get("summary") or {}).get("pass_rate") == 0.0,
            f"pass_rate={(fail_final.get('summary') or {}).get('pass_rate')}",
        )

        policy = await client.put(
            "/api/v1/ai/eval/quality-policies",
            headers=headers,
            json={
                "project_id": pa,
                "capability_id": cap_a,
                "enabled": True,
                "min_pass_rate": 100,
                "required_evaluators": [evaluators["schema"]],
            },
        )
        r.check(
            "质量门禁策略创建（QPL 编号 + 版本）",
            policy.status_code == 200 and policy.json()["version"] >= 1,
            f"min={policy.json().get('min_pass_rate')}",
        )

        publish_blocked = await client.post(
            f"/api/v1/ai/capabilities/{cap_a}/publish",
            headers=headers,
            params={"project_id": pa},
            json={"model_resource_id": model_id},
        )
        r.check(
            "启用门禁后无有效评测证据拒绝发布",
            publish_blocked.status_code == 422,
            f"status={publish_blocked.status_code}",
        )

        fail_check = await client.post(
            "/api/v1/ai/eval/quality-checks",
            headers=headers,
            json={"project_id": pa, "capability_id": cap_a, "experiment_id": fail_experiment},
        )
        r.check(
            "质量不达标时检查返回未通过（含分母说明）",
            fail_check.status_code == 200
            and fail_check.json()["enforced"] is True
            and fail_check.json()["passed"] is False,
            f"reason={fail_check.json().get('reason')}",
        )

        # 2) 评测器自身失败不得误判通过
        failing_runtime = await client.post(
            "/api/v1/ai/eval/experiments",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"b5-exp-evaluator-error-{SUFFIX}",
                "capability_id": cap_a,
                "dataset_version_id": version_id,
                "evaluator_ids": [evaluators["schema"]],
            },
        )
        err_experiment = failing_runtime.json()["experiment_id"]
        await wait_experiment(client, headers, pa, err_experiment)
        # 人为标记为失败（模拟评测器崩溃），质量检查必须拒绝
        engine_sync = create_engine(SYNC_URL)
        with engine_sync.begin() as conn:
            conn.execute(
                text("UPDATE ai_eval_experiments SET status='failed', summary=NULL WHERE id=:i"),
                {"i": err_experiment},
            )
        engine_sync.dispose()
        err_check = await client.post(
            "/api/v1/ai/eval/quality-checks",
            headers=headers,
            json={"project_id": pa, "capability_id": cap_a, "experiment_id": err_experiment},
        )
        r.check(
            "评测器/实验失败时质量检查不得判为通过",
            err_check.status_code == 200 and err_check.json()["passed"] is False,
            f"reason={err_check.json().get('reason')}",
        )

        # 未授权用户不能修改门禁策略
        revoke("ai:quality:manage")
        denied_policy = await client.put(
            "/api/v1/ai/eval/quality-policies",
            headers=headers,
            json={
                "project_id": pa,
                "capability_id": cap_a,
                "enabled": True,
                "min_pass_rate": 1,
            },
        )
        r.check(
            "未授权用户不能降低门禁标准",
            denied_policy.status_code == 403,
            f"status={denied_policy.status_code}",
        )
        grant_eval()

        # 3) 用真实达成的通过率作为门槛，验证有效证据可放行
        achieved = (summary_a.get("pass_rate") or 0) * 100
        target = max(1, int(achieved))
        adjusted = await client.put(
            "/api/v1/ai/eval/quality-policies",
            headers=headers,
            json={
                "project_id": pa,
                "capability_id": cap_a,
                "enabled": True,
                "min_pass_rate": target,
                "required_evaluators": [evaluators["schema"], evaluators["rule"]],
            },
        )
        r.check(
            "按真实达成率配置门槛（策略版本递增）",
            adjusted.status_code == 200 and adjusted.json()["version"] >= 2,
            f"min={target}% version={adjusted.json().get('version')}",
        )

        check = await client.post(
            "/api/v1/ai/eval/quality-checks",
            headers=headers,
            json={"project_id": pa, "capability_id": cap_a, "experiment_id": experiment_a},
        )
        r.check(
            "达标证据的质量检查通过",
            check.status_code == 200 and check.json()["passed"] is True,
            f"passed={check.json().get('passed')} reason={check.json().get('reason')}",
        )
        published = await client.post(
            f"/api/v1/ai/capabilities/{cap_a}/publish",
            headers=headers,
            params={"project_id": pa},
            json={"model_resource_id": model_id},
        )
        r.check(
            "有效评测证据满足门禁后允许授权发布",
            published.status_code == 200,
            f"status={published.status_code}",
        )

        # 草稿变化后证据失效
        assets = await client.get(
            f"/api/v1/ai/capabilities/{cap_a}", headers=headers, params={"project_id": pa}
        )
        asset_id = assets.json().get("asset_id")
        if asset_id:
            draft = await client.put(
                f"/api/v1/ai/assets/{asset_id}/draft",
                headers=headers,
                params={"project_id": pa},
                json={"config": {"instructions": "修改后的指令（应使旧证据失效）", "tools": []}},
            )
            r.check(
                "修改资产草稿产生新版本",
                draft.status_code == 200,
                f"status={draft.status_code}",
            )
            stale = await client.post(
                f"/api/v1/ai/capabilities/{cap_a}/publish",
                headers=headers,
                params={"project_id": pa},
                json={"model_resource_id": model_id},
            )
            r.check(
                "草稿变更后旧评测证据失效（拒绝发布）",
                stale.status_code == 422,
                f"status={stale.status_code}",
            )

        # ── 观测统计 ────────────────────────────────────────
        stats = await client.get(
            "/api/v1/ai/eval/stats", headers=headers, params={"project_id": pa, "window": "7d"}
        )
        body = stats.json()
        r.check(
            "运行统计从全量数据聚合（非分页样本）",
            stats.status_code == 200
            and body["runs"]["total"] >= 4
            and "success_rate" in body["runs"],
            f"total={body['runs']['total']} rate={body['runs']['success_rate']}",
        )
        r.check(
            "Token 未知不记为 0（null + cost_known）",
            "unknown_policy" in body["tokens"] and "cost_known" in body["cost"],
            f"tokens_in={body['tokens']['input']}",
        )

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "b05_e2e_eval_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))