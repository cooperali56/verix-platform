"""探索 Agno 3.3.2 组件 save/load/version/draft/published 语义（P02/P08 前置）。"""
from __future__ import annotations

import os

from agno.agent import Agent
from agno.db.sqlite.sqlite import SqliteDb

DB_FILE = os.path.join(os.path.dirname(__file__), "..", "evidence", "explore.db")


def main() -> None:
    if os.path.exists(DB_FILE):
        os.remove(DB_FILE)
    db = SqliteDb(db_file=DB_FILE)

    agent = Agent(name="explore-agent", description="探索", model=None)
    agent.instructions = "v1"
    v1 = agent.save(db=db, stage="draft")
    cid = agent.id
    print(f"save draft v1 -> version={v1}, id={cid!r}")

    agent.instructions = "v2"
    v2 = agent.save(db=db, stage="draft")
    print(f"save draft v2 -> version={v2}")

    agent.instructions = "v3-final"
    v3 = agent.save(db=db, stage="published")
    print(f"save published v3 -> version={v3}")

    def show(tag: str, **kw):
        loaded = Agent.load(cid, db=db, **kw)
        if loaded is None:
            print(f"  {tag}: None")
            return
        print(f"  {tag}: instructions={loaded.instructions!r} "
              f"_version={getattr(loaded, '_version', None)!r} _stage={getattr(loaded, '_stage', None)!r}")

    print("--- 加载行为 ---")
    show("默认(no args)")
    show("published_only=True", published_only=True)
    show("version=1", version=1)
    show("version=2", version=2)
    show("version=3", version=3)
    show("version=999(不存在)", version=999)

    # 组件列表
    try:
        comps = db.list_components()
        print("--- list_components ---")
        for c in comps:
            print("  ", c)
    except Exception as e:  # noqa: BLE001
        print(f"list_components FAILED: {type(e).__name__}: {e}")


if __name__ == "__main__":
    main()
