"""R01 真实模型验证：真实调用/Agent 执行/Tool Calling/结构化输出/异常超时/流式。"""
from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from pydantic import BaseModel  # noqa: E402

from agno.agent import Agent  # noqa: E402
from agno.models.openai import OpenAIChat  # noqa: E402
from agno.tools import tool  # noqa: E402

from llmutil import make_model, model_label  # noqa: E402
from pocutil import Reporter  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")


class TestCase(BaseModel):
    title: str
    steps: list[str]
    expected: str


@tool(description="两个整数相加")
def add(a: int, b: int) -> int:
    """Add two integers."""
    return a + b


def main() -> None:
    r = Reporter("R01_real_model")
    model = make_model()
    r.check("模型配置加载（凭据不落日志）", model_label().startswith("deepseek-flash"))

    # 1. 真实模型调用
    agent = Agent(name="r01-chat", model=model, instructions="你是测试助手，用简洁中文回答")
    resp = agent.run("请用一句话说明什么是边界值分析")
    content = str(getattr(resp, "content", "") or "")
    r.check("真实模型调用返回可解析响应", len(content) > 0, content[:40].replace("\n", " "))

    # 2. 真实 Agent 执行（带指令完成任务）
    resp2 = agent.run("用顿号列出三种常见的测试用例设计方法，只列名称，不要解释")
    content2 = str(getattr(resp2, "content", "") or "")
    r.check("真实 Agent 执行遵循指令产出结构化文本", "等价类" in content2 and "边界值" in content2, content2[:60].replace("\n", " "))

    # 3. Tool Calling
    calc_agent = Agent(name="r01-calc", model=model, tools=[add], instructions="用 add 工具计算")
    resp3 = calc_agent.run("请用工具计算 23 + 41，只回答数字")
    content3 = str(getattr(resp3, "content", "") or "")
    r.check("Tool Calling：Agent 调用函数工具得出正确结果", "64" in content3, f"content={content3!r}")

    # 4. Pydantic 结构化输出（output_schema + structured_outputs）
    try:
        struct_agent = Agent(
            name="r01-struct",
            model=model,
            output_schema=TestCase,
            structured_outputs=True,
            instructions="根据需求输出测试用例（title/steps/expected）",
        )
        resp4 = struct_agent.run("用户登录功能：输入正确账号密码后跳转首页")
        out = getattr(resp4, "content", None)
        ok_struct = isinstance(out, TestCase) and bool(out.title) and bool(out.steps) and bool(out.expected)
        r.check("Pydantic 结构化输出（output_schema + structured_outputs）", ok_struct, f"out={out!r}"[:120])
    except Exception as e:  # noqa: BLE001
        r.check(f"Pydantic 结构化输出: {type(e).__name__}: {str(e)[:100]}", False)

    # 5. 模型异常（错误 key → 401，agno 吞异常并记录到 RunOutput）
    from llmutil import load_llm_config

    cfg = load_llm_config()
    bad = OpenAIChat(id=cfg["LLM_MODEL"], base_url=cfg["LLM_BASE_URL"], api_key="sk-invalid", timeout=10)
    bad_agent = Agent(name="r01-bad", model=bad, retries=0)
    resp_bad = bad_agent.run("hi")
    err_marked = (
        getattr(resp_bad, "error_cause", None) is not None
        or "Authentication" in str(getattr(resp_bad, "content", "") or "")
    )
    r.check("模型异常可观测处理（RunOutput 记录错误，不崩溃）", err_marked, f"err={getattr(resp_bad, 'error_cause', None)!r}")

    # 6. 流式响应
    streamed = []
    try:
        for chunk in agent.run("数到 3：", stream=True):
            c = getattr(chunk, "content", None)
            if c:
                streamed.append(str(c))
        r.check("流式响应产出增量内容", len(streamed) > 0, f"chunks={len(streamed)}")
    except Exception as e:  # noqa: BLE001
        r.check(f"流式响应: {type(e).__name__}: {str(e)[:100]}", False)

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "r01_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(main())
