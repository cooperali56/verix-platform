"""P11 Evaluation & Gate：规则/Schema 评测（正例通过、负例失败）+ 负例阻止发布门禁。

不依赖模型：确定性 Schema 校验 + 规则断言。真实 Run/Trace 关联需模型（记录边界）。
"""
from __future__ import annotations

import os
import sys

from pydantic import BaseModel, ValidationError

from pocutil import Reporter

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")


# Capability 输出契约：测试用例
class TestCase(BaseModel):
    title: str
    steps: list[str]
    expected: str
    priority: str


class CaseGenOutput(BaseModel):
    test_cases: list[TestCase]
    coverage_notes: str


# 确定性规则评测
def rule_eval(output: CaseGenOutput) -> tuple[bool, list[str]]:
    errors: list[str] = []
    if not output.test_cases:
        errors.append("test_cases 为空")
    for tc in output.test_cases:
        if not tc.title.strip():
            errors.append("存在空标题")
        if tc.priority not in {"P0", "P1", "P2", "P3"}:
            errors.append(f"非法优先级: {tc.priority}")
    return (len(errors) == 0, errors)


def main() -> None:
    r = Reporter("P11_eval_and_gate")

    # 正例：符合 Schema 与规则
    good = CaseGenOutput(
        test_cases=[
            TestCase(title="登录成功", steps=["输入账号", "输入密码"], expected="跳转首页", priority="P0"),
            TestCase(title="边界值", steps=["输入 100"], expected="通过", priority="P1"),
        ],
        coverage_notes="覆盖正常与边界",
    )
    ok, errs = rule_eval(good)
    r.check("正例通过 Schema 校验（Pydantic 构造成功）", isinstance(good, CaseGenOutput))
    r.check("正例通过规则评测", ok and not errs, f"errs={errs}")

    # 负例 1：Schema 失败（缺字段）
    schema_fail = False
    try:
        CaseGenOutput(test_cases=[{"title": "缺 steps"}], coverage_notes="x")  # type: ignore[arg-type]
    except ValidationError:
        schema_fail = True
    r.check("负例失败：Schema 校验拒绝缺字段输出", schema_fail)

    # 负例 2：规则失败（非法优先级）
    bad = CaseGenOutput(
        test_cases=[TestCase(title="x", steps=["s"], expected="e", priority="P9")],
        coverage_notes="x",
    )
    ok_bad, errs_bad = rule_eval(bad)
    r.check("负例失败：规则评测拒绝非法枚举值", not ok_bad and any("非法优先级" in e for e in errs_bad), f"errs={errs_bad}")

    # 发布门禁：正例放行、负例阻断
    def release_gate(output: CaseGenOutput) -> str:
        try:
            CaseGenOutput.model_validate(output.model_dump())
        except ValidationError:
            return "BLOCKED"
        ok_, errs_ = rule_eval(output)
        return "APPROVED" if ok_ else "BLOCKED"

    r.check("发布门禁放行正例", release_gate(good) == "APPROVED")
    r.check("发布门禁阻断负例", release_gate(bad) == "BLOCKED")

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "p11_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(main())
