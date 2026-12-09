"""R05 版本锁定及权限安全：Agno 组件在 PostgreSQL 持久化 + 依赖(Skill/Tool)版本固定。"""
from __future__ import annotations

import os
import sys

from agno.agent import Agent
from agno.db.postgres.postgres import PostgresDb
from agno.models.openai import OpenAIChat
from agno.registry import Registry
from agno.skills import LocalSkills
from agno.tools import tool

from pocutil import Reporter

FIXTURES = os.path.join(os.path.dirname(__file__), "..", "fixtures", "skills")
EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
DB_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"


@tool(description="两个整数相加")
def add(a: int, b: int) -> int:
    """Add two integers."""
    return a + b


def main() -> None:
    r = Reporter("R05_version_lock_postgres")
    model = OpenAIChat(id="gpt-4o-mini")

    # 1. PostgreSQL 持久化
    try:
        db = PostgresDb(db_url=DB_URL)
    except Exception as e:  # noqa: BLE001
        r.check(f"PostgresDb 连接失败: {type(e).__name__}: {e}", False)
        print(r.dump())
        sys.exit(1)
    r.check("PostgresDb 连接隔离 PostgreSQL", True)

    reg = Registry(name="r05-registry", tools=[add])
    skill_v1 = LocalSkills(os.path.join(FIXTURES, "boundary-analysis")).load()[0]

    # 清理已存在的组件（可重复运行）
    try:
        db.delete_component(component_id="r05-case-agent", hard_delete=True, require_no_dependents=False)
    except Exception:  # noqa: BLE001
        pass

    # 2. Agent 引用 Skill v1 + 工具，发布
    agent = Agent(name="r05-case-agent", description="用例设计", model=model, skills=[skill_v1], tools=[add])
    agent.instructions = "v1: 边界值分析"
    v1 = agent.save(db=db, stage="published")
    cid = agent.id
    r.check("Agent 在 PostgreSQL 中发布（组件+配置持久化）", v1 is not None and cid == "r05-case-agent")

    # 3. 草稿修改（新版本），不影响已发布
    agent.instructions = "v2: 边界值+等价类"
    v2 = agent.save(db=db, stage="draft")
    r.check("草稿修改生成新版本且不改变已发布", v2 is not None and v2 > v1)

    live = Agent.load(cid, db=db, published_only=True, registry=reg)
    r.check(
        "已发布版本不因草稿修改而变化（指令一致）",
        live is not None and str(live.instructions) == "v1: 边界值分析",
        f"got={str(live.instructions) if live else None}",
    )

    # 4. 精确版本加载 + 工具依赖版本固定
    old = Agent.load(cid, db=db, version=1, registry=reg)
    r.check(
        "version=1 精确加载（工具依赖固定为 add）",
        old is not None and {getattr(t, "name", str(t)) for t in (old.tools or [])} == {"add"},
    )

    # 5. Skill 依赖版本固定：Agno Agent 快照不序列化 skills（能力边界，已实测）
    loaded_skills = getattr(old, "skills", None)
    r.check(
        "能力边界：Agent 组件快照不序列化 skills（Skill 版本需 VERIX 层在 Capability 快照单独固定）",
        loaded_skills is None or loaded_skills == [],
        f"skills={[(s.name, s.metadata.get('version')) for s in (loaded_skills or [])]!r}",
    )

    # 6. 无 Registry 时工具不可执行（未授权实现不随快照持久化）
    no_reg = Agent.load(cid, db=db, version=1)
    exec_callable = any(callable(getattr(t, "entrypoint", None)) for t in (no_reg.tools or []))
    r.check("无 Registry 时函数工具不可执行（依赖实现不随快照持久化）", not exec_callable)

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "r05_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(main())
