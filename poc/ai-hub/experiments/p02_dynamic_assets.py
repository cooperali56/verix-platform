"""P02 动态资产 + P08 版本锁定（机制层）：Agno 组件草稿/发布/版本/持久化。

不触发真实模型调用：save/load 是持久化操作。OpenAIChat 仅作为模型标识
存在，使工具可被序列化（parse_tools 需要 model 推断 schema）。
"""
from __future__ import annotations

import os
import subprocess
import sys

from agno.agent import Agent
from agno.db.sqlite.sqlite import SqliteDb
from agno.models.openai import OpenAIChat
from agno.registry import Registry
from agno.tools import tool

from pocutil import Reporter

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
DB_FILE = os.path.join(EVIDENCE, "p02_components.db")
PY = os.path.join(os.path.dirname(__file__), "..", ".venv", "bin", "python")
MODEL_ID = "gpt-4o-mini"  # 仅作标识，本实验不调用


@tool(description="两个整数相加")
def add(a: int, b: int) -> int:
    """Add two integers."""
    return a + b


@tool(description="两个整数相减")
def subtract(a: int, b: int) -> int:
    """Subtract two integers."""
    return a - b


def instructions_of(agent: Agent) -> str:
    return str(agent.instructions)


def tool_names(agent: Agent) -> set[str]:
    return {getattr(t, "name", str(t)) for t in (agent.tools or [])}


def tool_callable(agent: Agent, name: str) -> bool:
    for t in agent.tools or []:
        if getattr(t, "name", None) == name:
            return callable(getattr(t, "entrypoint", None))
    return False


def main() -> None:
    r = Reporter("P02_dynamic_assets_and_version")
    if os.path.exists(DB_FILE):
        os.remove(DB_FILE)
    db = SqliteDb(db_file=DB_FILE)
    reg = Registry(name="p02-registry", tools=[add, subtract])
    model = OpenAIChat(id=MODEL_ID)

    # 1. 草稿 v1：仅 add 工具
    agent = Agent(name="case-design-agent", description="测试用例设计", model=model)
    agent.instructions = "v1: 仅边界值分析"
    agent.tools = [add]
    v1 = agent.save(db=db, stage="draft")
    cid = agent.id
    r.check("保存草稿返回版本号且组件 id 由 name 生成", v1 == 1 and isinstance(cid, str) and cid == "case-design-agent")

    # 2. 草稿 v2：修改指令 + 增加工具
    agent.instructions = "v2: 边界值 + 等价类划分"
    agent.tools = [add, subtract]
    v2 = agent.save(db=db, stage="draft")
    r.check("修改后保存生成新草稿版本", v2 == 2)

    # 3. 发布 v3
    agent.instructions = "v3: 发布版（边界值+等价类+判定表）"
    agent.tools = [add, subtract]
    v3 = agent.save(db=db, stage="published")
    r.check("发布生成新版本", v3 == 3)

    # 4. 发布后再建草稿 v4（不应改变 current_version）
    agent.instructions = "v4: 未发布的下一草稿"
    agent.tools = [add]
    v4 = agent.save(db=db, stage="draft")
    r.check("发布后新草稿生成新版本", v4 == 4)

    # 未发布草稿不可通过正式路径调用
    live = Agent.load(cid, db=db, published_only=True, registry=reg)
    r.check(
        "未发布草稿不可通过 published_only 正式路径调用",
        live is not None and instructions_of(live) == "v3: 发布版（边界值+等价类+判定表）",
        f"got={instructions_of(live) if live else None}",
    )
    # 默认加载走 current_version（published）
    default = Agent.load(cid, db=db, registry=reg)
    r.check(
        "默认加载返回 current_version（已发布），草稿不落入默认路径",
        default is not None and instructions_of(default) == "v3: 发布版（边界值+等价类+判定表）",
        f"got={instructions_of(default) if default else None}",
    )
    # 草稿只能显式版本访问
    draft_v4 = Agent.load(cid, db=db, version=4, registry=reg)
    r.check(
        "草稿仅能通过显式 version 访问",
        draft_v4 is not None and instructions_of(draft_v4) == "v4: 未发布的下一草稿",
    )

    # 精确版本加载：指令 + 工具集合
    old = Agent.load(cid, db=db, version=1, registry=reg)
    r.check(
        "version=1 精确加载旧版本（指令+工具集合一致）",
        old is not None
        and instructions_of(old) == "v1: 仅边界值分析"
        and tool_names(old) == {"add"},
        f"tools={tool_names(old) if old else None}",
    )
    mid = Agent.load(cid, db=db, version=2, registry=reg)
    r.check(
        "version=2 精确加载中间版本（含新增工具）",
        mid is not None and tool_names(mid) == {"add", "subtract"},
        f"tools={tool_names(mid) if mid else None}",
    )

    # 工具可执行性：registry 还原 vs 无 registry
    r.check("registry 还原的函数工具可执行", tool_callable(old, "add"))
    no_reg = Agent.load(cid, db=db, version=1)
    r.check(
        "无 registry 时函数工具不可执行（安全边界：实现不随快照持久化）",
        not tool_callable(no_reg, "add"),
        "entrypoint 为 None，仅存 name/schema 引用",
    )

    # 组件列表与 current_version
    comps, _total = db.list_components()
    comp = next((c for c in comps if c.get("component_id") == cid), None)
    r.check(
        "组件列表可见且 current_version 指向已发布版本",
        comp is not None and comp.get("current_version") == 3,
        f"current_version={comp.get('current_version') if comp else None}",
    )

    # 持久化 + 重启后查询（子进程重新打开同一 SQLite 文件）
    probe = f"""
import sys
sys.path.insert(0, {os.path.dirname(os.path.abspath(__file__))!r})
from agno.agent import Agent
from agno.db.sqlite.sqlite import SqliteDb
db = SqliteDb(db_file={DB_FILE!r})
a = Agent.load({cid!r}, db=db, version=3)
print("RELOADED_OK" if a is not None and str(a.instructions).startswith("v3:") else "RELOADED_FAIL")
"""
    result = subprocess.run([PY, "-c", probe], capture_output=True, text=True, timeout=60)
    r.check(
        "重启（新进程）后可查询已发布版本",
        "RELOADED_OK" in result.stdout,
        f"stdout={result.stdout.strip()!r} stderr={result.stderr.strip()[:200]!r}",
    )

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "p02_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(main())
