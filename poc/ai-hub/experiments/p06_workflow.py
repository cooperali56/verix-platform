"""P06 Workflow：原生基础流程编排两节点、结构化结果、节点状态、异常节点可见。

节点为纯函数 step（组合函数工具），不触发模型调用。Agent 节点需真实模型，
本实验记录该边界。
"""
from __future__ import annotations

import os
import sys

from agno.workflow import Workflow
from agno.workflow.types import StepInput, StepOutput

from pocutil import Reporter

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")


def boundary_values(low: int, high: int) -> list[int]:
    """边界值工具：返回 [low-1, low, high, high+1]。"""
    return [low - 1, low, high, high + 1]


def step_parse(inp: StepInput) -> StepOutput:
    data = inp.input if isinstance(inp.input, dict) else {}
    low, high = int(data.get("low", 1)), int(data.get("high", 100))
    values = boundary_values(low, high)
    return StepOutput(content={"low": low, "high": high, "values": values})


def step_verify(inp: StepInput) -> StepOutput:
    prev = inp.previous_step_content or {}
    values = prev.get("values", [])
    return StepOutput(
        content={"count": len(values), "valid": values[1] == prev.get("low") and values[2] == prev.get("high")}
    )


def step_failing(inp: StepInput) -> StepOutput:
    raise ValueError("模拟异常节点：输入非法")


def main() -> None:
    r = Reporter("P06_workflow")

    # 两节点成功流程
    wf = Workflow(name="case-gen-flow", steps=[step_parse, step_verify])
    out = wf.run(input={"low": 1, "high": 100})
    r.check(
        "Workflow 实际运行至少两节点（固定输入）",
        out is not None and len(out.step_results) == 2,
        f"steps={len(out.step_results)}",
    )
    r.check(
        "结构化最终结果符合契约",
        out.content == {"count": 4, "valid": True},
        f"content={out.content!r}",
    )
    names = [s.step_name for s in out.step_results]
    r.check(
        "节点顺序与状态可见（step_results）",
        names == ["step_parse", "step_verify"] and all(s.success for s in out.step_results),
        f"names={names}",
    )
    r.check("节点传递上一步输出（previous_step_content）", out.content.get("count") == 4)
    r.check("运行生成 run_id 与 workflow_id", bool(out.run_id) and out.workflow_id == "case-gen-flow")

    # 异常节点可见
    wf_err = Workflow(name="err-flow", steps=[step_parse, step_failing])
    out_err = wf_err.run(input={"low": 1, "high": 100})
    failed = [s for s in out_err.step_results if not s.success]
    r.check(
        "异常节点可见（step_results 中 success=False 且携带 error）",
        len(failed) == 1 and failed[0].error == "模拟异常节点：输入非法",
        f"failed={[(s.step_name, s.error) for s in failed]!r}",
    )
    r.check("异常节点 success=False 可观测", any(not s.success for s in out_err.step_results))

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "p06_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(main())
