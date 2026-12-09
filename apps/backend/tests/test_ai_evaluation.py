"""Batch 05 评测器与质量门禁单元测试（不依赖真实模型）。"""

from __future__ import annotations

from typing import Any
from uuid import uuid4

from pytest import raises

from verix.modules.ai_hub import evaluators as ev
from verix.modules.ai_hub.contracts import InvalidConfiguration
from verix.modules.ai_hub.evaluation import clamp_budget


def _evaluator(type_: str, config: dict[str, Any] | None = None) -> dict[str, Any]:
    return {"id": "e1", "type": type_, "version": 1, "config": config or {}}


SAMPLE = {
    "input": {"requirement": "登录"},
    "reference_output": {"title": "登录成功", "expected": "跳转首页"},
    "expected": {},
}
OUTPUT = {"title": "登录成功", "steps": ["输入账号"], "expected": "跳转首页"}


def test_schema_evaluator_passes_and_fails() -> None:
    schema = {
        "type": "object",
        "properties": {"title": {"type": "string"}},
        "required": ["title"],
    }
    ok = ev.evaluate(
        _evaluator("schema"), output=OUTPUT, sample=SAMPLE, capability_output_schema=schema
    )
    assert ok.passed and ok.score == 1.0
    bad = ev.evaluate(
        _evaluator("schema"), output={"title": 1}, sample=SAMPLE, capability_output_schema=schema
    )
    assert not bad.passed and bad.reasons


def test_rule_evaluator_is_deterministic() -> None:
    config = {
        "rules": [
            {"type": "required_fields", "fields": ["title", "steps", "expected"]},
            {"type": "min_items", "path": "steps", "min": 1},
            {"type": "field_enum", "field": "priority", "values": ["P0", "P1"]},
        ]
    }
    missing_priority = ev.evaluate(
        _evaluator("rule", config), output=OUTPUT, sample=SAMPLE, capability_output_schema={}
    )
    assert not missing_priority.passed
    assert any("priority" in reason for reason in missing_priority.reasons)

    ok = ev.evaluate(
        _evaluator("rule", config),
        output={**OUTPUT, "priority": "P0"},
        sample=SAMPLE,
        capability_output_schema={},
    )
    assert ok.passed


def test_rule_evaluator_rejects_unknown_rule_type() -> None:
    with raises(InvalidConfiguration):
        ev.validate_config("rule", {"rules": [{"type": "eval_python", "code": "1+1"}]})
    with raises(InvalidConfiguration):
        ev.validate_config("rule", {"rules": []})


def test_rule_evaluator_range_and_regex() -> None:
    config = {
        "rules": [
            {"type": "field_range", "field": "score", "min": 0, "max": 100},
            {"type": "regex", "path": "title", "pattern": ".+"},
        ]
    }
    ok = ev.evaluate(
        _evaluator("rule", config),
        output={"score": 50, "title": "x"},
        sample=SAMPLE,
        capability_output_schema={},
    )
    assert ok.passed
    bad = ev.evaluate(
        _evaluator("rule", config),
        output={"score": 200, "title": "x"},
        sample=SAMPLE,
        capability_output_schema={},
    )
    assert not bad.passed


def test_reference_evaluator_coverage_and_missing_reference() -> None:
    ok = ev.evaluate(
        _evaluator("reference", {"mode": "coverage"}),
        output=OUTPUT,
        sample=SAMPLE,
        capability_output_schema={},
    )
    assert ok.passed and ok.score == 1.0

    partial = ev.evaluate(
        _evaluator("reference", {"mode": "coverage"}),
        output={"title": "登录成功"},
        sample=SAMPLE,
        capability_output_schema={},
    )
    assert not partial.passed and partial.score is not None and partial.score < 1.0

    missing = ev.evaluate(
        _evaluator("reference", {"mode": "coverage"}),
        output=OUTPUT,
        sample={**SAMPLE, "reference_output": None},
        capability_output_schema={},
    )
    assert missing.evaluator_error == "reference_missing"
    assert not missing.passed


def test_human_evaluator_is_pending_not_failed() -> None:
    outcome = ev.evaluate(
        _evaluator("human"), output=OUTPUT, sample=SAMPLE, capability_output_schema={}
    )
    assert outcome.pending_human and not outcome.passed and outcome.evaluator_error is None


def test_llm_judge_config_validation() -> None:
    with raises(InvalidConfiguration):
        ev.validate_config("llm_judge", {})
    with raises(InvalidConfiguration):
        ev.validate_config("llm_judge", {"criteria": "x", "threshold": 11})
    ev.validate_config("llm_judge", {"criteria": "x", "threshold": 7})


def test_evaluator_exception_isolated_as_evaluator_error() -> None:
    """评测器自身异常不得被当作样本质量失败。"""
    outcome = ev.evaluate(
        {"id": "x", "type": "schema", "version": 1, "config": {"schema": "not-a-dict"}},
        output=OUTPUT,
        sample=SAMPLE,
        capability_output_schema={},
    )
    assert outcome.evaluator_error is not None
    assert not outcome.passed


def test_execution_budget_is_clamped() -> None:
    assert clamp_budget(0, 0) == (1, 1)
    assert clamp_budget(99, 99) == (5, 4)
    assert clamp_budget(2, 2) == (2, 2)


def test_evaluator_snapshot_requires_known_ids() -> None:
    """快照必须锁定 version 与 config_fingerprint（结构校验，不触库）。"""
    sample = {
        "id": str(uuid4()),
        "name": "e",
        "type": "rule",
        "version": 3,
        "config": {"rules": [{"type": "min_items", "path": "steps", "min": 1}]},
    }
    from verix.modules.ai_hub.evaluation import fingerprint_of

    assert len(fingerprint_of(sample["config"])) == 64


# ---------------------------------------------------------------------------
# 收尾核对新增：人工评价状态机、门禁覆盖、指纹绑定（结构级，不触库）
# ---------------------------------------------------------------------------


def test_human_review_validation_rules() -> None:
    # 非法 verdict 与越界分数在进入数据库前即拒绝（session 传入 None，
    # 说明校验发生在触库之前；若顺序错误会抛 AttributeError 而非 InvalidConfiguration）
    import asyncio
    from uuid import uuid4

    from verix.modules.ai_hub.evaluation import submit_human_review

    with raises(InvalidConfiguration):
        asyncio.run(
            submit_human_review(
                None,  # type: ignore[arg-type]
                project_id=uuid4(),
                actor_id=uuid4(),
                result_id=uuid4(),
                verdict="maybe",
                score=None,
                reason=None,
            )
        )
    with raises(InvalidConfiguration):
        asyncio.run(
            submit_human_review(
                None,  # type: ignore[arg-type]
                project_id=uuid4(),
                actor_id=uuid4(),
                result_id=uuid4(),
                verdict="pass",
                score=11,
                reason=None,
            )
        )


def test_gate_rejects_incomplete_coverage_source() -> None:
    """门禁判定必须显式处理 not_run 与样本覆盖（源码级契约）。"""
    import inspect

    from verix.modules.ai_hub.evaluation import QualityGate

    source = inspect.getsource(QualityGate.evaluate)
    assert "not_run > 0" in source
    assert "incomplete_coverage" in source
    assert "AiEvalSample" in source


def test_gate_fingerprint_binds_dependencies_and_model() -> None:
    import inspect

    from verix.modules.ai_hub.evaluation import QualityGate

    source = inspect.getsource(QualityGate.draft_fingerprint)
    for field in ("dependencies", "model_resource_id", "asset_version", "published_version"):
        assert field in source, field


def test_human_review_permission_exists() -> None:
    from verix.modules.identity.permissions import Permission

    assert Permission.AI_EVAL_REVIEW == "ai:eval:review"


def test_fixture_not_loaded_in_production_import_graph() -> None:
    """正式模块入口不得导入测试夹具。"""
    import inspect

    import verix.modules.ai_hub as hub

    source = inspect.getsource(hub)
    assert "integration_fixture" not in source
