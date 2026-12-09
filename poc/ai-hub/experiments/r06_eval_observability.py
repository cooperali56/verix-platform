"""R06 真实评测及运行观测：Token 用量/耗时/异常记录 + 发布门禁（正例通过、负例阻断）。"""
from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from pydantic import BaseModel, ValidationError  # noqa: E402

from agno.agent import Agent  # noqa: E402

from llmutil import make_model, model_label  # noqa: E402
from pocutil import Reporter  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")


class TestCase(BaseModel):
    title: str
    steps: list[str]
    expected: str


def rule_eval(out: TestCase) -> bool:
    return bool(out.title.strip()) and len(out.steps) > 0 and bool(out.expected.strip())


def main() -> None:
    r = Reporter("R06_eval_and_observability")
    model = make_model()
    r.check("模型配置（观测用）", model_label().startswith("deepseek-flash"))

    # 1. 真实 Run 的 Token 用量 + 耗时（RunMetrics）
    struct_agent = Agent(
        name="r06-struct",
        model=model,
        output_schema=TestCase,
        structured_outputs=True,
        instructions="根据需求输出测试用例（title/steps/expected）",
    )
    resp = struct_agent.run("用户登录：输入正确账号密码后跳转首页")
    m = getattr(resp, "metrics", None)
    r.check(
        "真实 Run 记录 Token 用量（input/output/total > 0）",
        m is not None and (m.input_tokens or 0) > 0 and (m.output_tokens or 0) > 0,
        f"in={m.input_tokens if m else None} out={m.output_tokens if m else None} total={m.total_tokens if m else None}",
    )
    r.check(
        "真实 Run 记录执行耗时（duration > 0）",
        m is not None and (getattr(m, "duration", 0) or 0) > 0,
        f"duration={getattr(m, 'duration', None) if m else None}",
    )

    # 2. 结构化输出 + 发布门禁：正例通过
    out = getattr(resp, "content", None)
    r.check("发布门禁放行正例（Schema + 规则通过）", isinstance(out, TestCase) and rule_eval(out))

    # 3. 发布门禁：负例阻断（规则评测拒绝空字段）
    bad = TestCase(title="", steps=[], expected="")
    r.check("发布门禁阻断负例（规则评测拒绝空 title/steps）", not rule_eval(bad), f"title={bad.title!r} steps={bad.steps!r}")

    # 4. 异常 Run 仍可观测（错误 key → error_cause 记录，不崩溃）
    from agno.models.openai import OpenAIChat
    from llmutil import load_llm_config

    cfg = load_llm_config()
    bad_model = OpenAIChat(id=cfg["LLM_MODEL"], base_url=cfg["LLM_BASE_URL"], api_key="sk-invalid", timeout=10)
    bad_agent = Agent(name="r06-bad", model=bad_model, retries=0)
    bad_resp = bad_agent.run("hi")
    err_visible = getattr(bad_resp, "error_cause", None) is not None or "Authentication" in str(getattr(bad_resp, "content", "") or "")
    r.check("异常 Run 可观测（error_cause/错误信息记录，不崩溃）", err_visible)

    # 5. 敏感数据脱敏：模型上下文不包含凭据原文（检查 agent 序列化不含 key）
    cfg = load_llm_config()
    key = cfg.get("LLM_API_KEY", "")
    serialized = str(struct_agent.to_dict())
    r.check("敏感数据脱敏：Agent 配置序列化不含 API key 原文", key not in serialized, f"key_len={len(key)}")

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "r06_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(main())
