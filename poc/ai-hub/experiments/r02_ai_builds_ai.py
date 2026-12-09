"""R02 AI 创建 AI：Builder Agent 通过工具实际创建并持久化 Agent 草稿（非输出文本）。"""
from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from agno.agent import Agent  # noqa: E402
from agno.db.postgres.postgres import PostgresDb  # noqa: E402
from agno.tools import tool  # noqa: E402

from llmutil import make_model  # noqa: E402
from pocutil import Reporter  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
DB_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"

# 已有资产（供搜索复用）
EXISTING_ASSETS = [
    {"type": "skill", "name": "boundary-analysis", "version": "1.0.0", "description": "边界值分析"},
    {"type": "skill", "name": "equivalence-partitioning", "version": "1.0.0", "description": "等价类划分"},
    {"type": "tool", "name": "add", "description": "两个整数相加"},
]


def main() -> None:
    r = Reporter("R02_ai_builds_ai")
    model = make_model()
    db = PostgresDb(db_url=DB_URL)

    # 清理
    try:
        db.delete_component(component_id="builder-created-agent", hard_delete=True, require_no_dependents=False)
    except Exception:  # noqa: BLE001
        pass

    # 工具：搜索已有资产
    @tool(description="按关键词搜索已有 AI 资产（Skill/Tool），返回匹配列表")
    def search_assets(query: str) -> str:
        """搜索资产。"""
        import json

        hits = [a for a in EXISTING_ASSETS if query.lower() in a["name"].lower() or query.lower() in a["description"].lower()]
        return json.dumps(hits, ensure_ascii=False)

    # 工具：实际创建 Agent 草稿并持久化（闭包捕获 db）
    @tool(description="创建 Agent 草稿并持久化到数据库（仅草稿，不发布）")
    def create_agent_draft(name: str, instructions: str) -> str:
        """创建并持久化 Agent 草稿。"""
        agent = Agent(name=name, model=model, instructions=instructions)
        version = agent.save(db=db, stage="draft")
        return f"CREATED id={agent.id} version={version}"

    # Builder Agent（仅授予搜索 + 创建草稿，无发布工具）
    builder = Agent(
        name="ai-builder",
        model=model,
        tools=[search_assets, create_agent_draft],
        instructions=(
            "你是 AI 资产构建助手。严格按以下流程执行："
            "第一步，调用 search_assets 搜索已有资产；"
            "第二步，无论搜索结果如何，都必须立即调用 create_agent_draft 工具实际创建草稿。"
            "禁止只描述计划而不调用工具；禁止把创建结果写成 JSON 文本。"
        ),
    )

    # 1. Builder 根据自然语言需求搜索并创建草稿
    resp = builder.run(
        "创建「测试用例设计」Agent 草稿：name=builder-created-agent，指令应使用边界值分析法生成测试用例。"
        "先搜索 boundary 资产，然后立即调用 create_agent_draft 工具创建草稿。"
    )
    content = str(getattr(resp, "content", "") or "")
    r.check(
        "Builder 搜索并复用已有资产（命中 boundary-analysis skill）",
        "boundary-analysis" in content,
        content[:120].replace("\n", " "),
    )

    # 2. 草稿实际持久化（非文本输出）
    draft = Agent.load("builder-created-agent", db=db, published_only=False)
    r.check(
        "草稿实际持久化到数据库（可加载，instructions 含边界值）",
        draft is not None and "边界值" in str(draft.instructions),
        f"instructions={str(getattr(draft, 'instructions', None))[:60]!r}",
    )

    # 3. 草稿未发布：published_only 路径不可见
    published = Agent.load("builder-created-agent", db=db, published_only=True)
    r.check("Builder 仅创建草稿，未发布（published_only 不可见）", published is None)

    # 4. Builder 未获发布能力（工具集无 publish，验证 Builder 工具列表）
    builder_tools = {getattr(t, "name", str(t)) for t in (builder.tools or [])}
    r.check(
        "Builder 无发布工具（工具集仅搜索+创建草稿）",
        "create_agent_draft" in builder_tools and "search_assets" in builder_tools and "publish" not in str(builder_tools),
        f"tools={builder_tools}",
    )

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "r02_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(main())
