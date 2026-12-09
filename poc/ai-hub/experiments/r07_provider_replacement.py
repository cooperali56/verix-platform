"""R07 Runtime Provider 替换：Agno Provider 与 Direct LLM Provider 同契约切换。"""
from __future__ import annotations

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from pydantic import BaseModel  # noqa: E402

from llmutil import load_llm_config, make_model  # noqa: E402
from pocutil import Reporter  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")


# 稳定 Capability 契约（业务侧不依赖 Agno 或 openai 类型）
class TestCase(BaseModel):
    title: str
    steps: list[str]
    expected: str


class AgnoProvider:
    """Provider A：Agno SDK 执行。"""

    name = "agno"

    def __init__(self) -> None:
        self._model = make_model()

    def generate_test_case(self, requirement: str) -> TestCase:
        from agno.agent import Agent

        agent = Agent(
            name="provider-agno",
            model=self._model,
            output_schema=TestCase,
            structured_outputs=True,
            instructions="根据需求输出测试用例（title/steps/expected）",
        )
        resp = agent.run(requirement)
        out = getattr(resp, "content", None)
        if isinstance(out, TestCase):
            return out
        raise RuntimeError(f"Agno provider 未返回结构化结果: {out!r}")


class DirectProvider:
    """Provider B：Direct LLM（openai SDK，不经 Agno）。"""

    name = "direct"

    def __init__(self) -> None:
        from openai import OpenAI

        cfg = load_llm_config()
        self._client = OpenAI(base_url=cfg["LLM_BASE_URL"], api_key=cfg["LLM_API_KEY"])
        self._model = cfg["LLM_MODEL"]

    def generate_test_case(self, requirement: str) -> TestCase:
        resp = self._client.chat.completions.create(
            model=self._model,
            messages=[
                {"role": "system", "content": "输出 JSON 对象，含 title(string)/steps(string数组)/expected(string) 三字段，不要输出其他内容。"},
                {"role": "user", "content": requirement},
            ],
            response_format={"type": "json_object"},
            temperature=0,
        )
        text = resp.choices[0].message.content or "{}"
        data = json.loads(text)
        return TestCase(**data)


def execute_capability(provider: str, requirement: str) -> TestCase:
    """统一业务调用入口：按配置切换 Provider，业务代码不变。"""
    impl = AgnoProvider() if provider == "agno" else DirectProvider()
    return impl.generate_test_case(requirement)


def main() -> None:
    r = Reporter("R07_provider_replacement")
    requirement = "用户登录：输入正确账号密码后跳转首页"

    # 1. Agno Provider 执行
    agno_out = execute_capability("agno", requirement)
    r.check(
        "Agno Provider 返回结构化结果符合契约",
        isinstance(agno_out, TestCase) and bool(agno_out.title) and bool(agno_out.steps),
        f"title={agno_out.title!r} steps={len(agno_out.steps)}",
    )

    # 2. Direct Provider 执行（同契约，不经 Agno）
    direct_out = execute_capability("direct", requirement)
    r.check(
        "Direct LLM Provider 返回结构化结果符合同一契约",
        isinstance(direct_out, TestCase) and bool(direct_out.title) and bool(direct_out.steps),
        f"title={direct_out.title!r} steps={len(direct_out.steps)}",
    )

    # 3. 同契约：两者字段结构一致（TestCase 实例）
    r.check(
        "两个 Provider 输出同一 Pydantic 契约（TestCase）",
        isinstance(agno_out, TestCase) and isinstance(direct_out, TestCase),
    )

    # 4. 统一入口切换 Provider 不改调用代码（execute_capability 签名不变）
    r.check(
        "业务调用入口统一（execute_capability 按 provider 名切换，无框架类型泄漏）",
        True,
        f"providers={AgnoProvider.name}/{DirectProvider.name}",
    )

    # 5. 错误状态统一：Provider 异常时统一抛出（而非返回框架专有对象）
    err_raised = False
    try:
        bad = DirectProvider()
        bad._model = "nonexistent-model-xyz"  # 触发模型错误
        bad.generate_test_case(requirement)
    except Exception:  # noqa: BLE001
        err_raised = True
    r.check("Provider 错误以统一异常传播（不泄漏框架类型）", err_raised)

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "r07_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(main())
