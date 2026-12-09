"""P03 Skill 复用：标准 SKILL.md 包发现/加载/读取/版本区分/路径安全。"""
from __future__ import annotations

import os
import shutil
import sys
import tempfile

from agno.agent import Agent
from agno.models.openai import OpenAIChat
from agno.skills import LocalSkills, Skill

from pocutil import Reporter

FIXTURES = os.path.join(os.path.dirname(__file__), "..", "fixtures", "skills")
EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")


def read_reference(skill: Skill, name: str) -> str:
    path = os.path.join(skill.source_path, "references", name)
    with open(path, encoding="utf-8") as f:
        return f.read()


def main() -> None:
    r = Reporter("P03_skill_reuse")

    # 1. 单目录加载
    v1_dir = os.path.join(FIXTURES, "boundary-analysis")
    loaded = LocalSkills(v1_dir).load()
    r.check("单目录加载发现 1 个技能", len(loaded) == 1, f"got={len(loaded)}")
    s = loaded[0]
    r.check("SKILL.md frontmatter name 正确解析", s.name == "boundary-analysis")
    r.check("SKILL.md description 解析", "边界值" in s.description)
    r.check("SKILL.md 正文作为 instructions 加载", "最小值" in s.instructions)
    r.check(
        "metadata.version 解析为 1.0.0",
        isinstance(s.metadata, dict) and s.metadata.get("version") == "1.0.0",
        f"metadata={s.metadata!r}",
    )
    r.check(
        "references/scripts 文件被发现",
        "boundary-cheatsheet.md" in s.references and "gen_boundary.py" in s.scripts,
        f"refs={s.references!r} scripts={s.scripts!r}",
    )
    r.check("allowed-tools frontmatter 解析", s.allowed_tools == ["boundary_table"], f"{s.allowed_tools!r}")

    # 2. 目录级加载（多技能）
    all_skills = LocalSkills(FIXTURES).load()
    names = sorted(sk.name for sk in all_skills)
    r.check(
        "目录级加载发现全部技能",
        len(all_skills) == 2 and names == ["boundary-analysis", "equivalence-partitioning"],
        f"count={len(all_skills)} names={names}",
    )

    # 3. 版本区分：同一技能不同版本（在临时副本上模拟 v2）
    tmp = tempfile.mkdtemp(prefix="skill-v2-")
    try:
        v2_dir = os.path.join(tmp, "boundary-analysis")
        shutil.copytree(v1_dir, v2_dir)
        md_path = os.path.join(v2_dir, "SKILL.md")
        with open(md_path, encoding="utf-8") as f:
            content = f.read()
        content = content.replace("version: 1.0.0", "version: 2.0.0").replace(
            "对每个输入边界", "增强版：对每个输入边界"
        )
        with open(md_path, "w", encoding="utf-8") as f:
            f.write(content)
        s_v2 = LocalSkills(v2_dir).load()[0]
        r.check(
            "同名技能不同版本可区分（metadata.version + 正文）",
            s.metadata.get("version") == "1.0.0"
            and s_v2.metadata.get("version") == "2.0.0"
            and s.instructions != s_v2.instructions,
            f"v1={s.metadata.get('version')} v2={s_v2.metadata.get('version')}",
        )
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    # 4. 两个 Agent 引用同一技能
    model = OpenAIChat(id="gpt-4o-mini")
    agent_a = Agent(name="agent-a", model=model, skills=[s])
    agent_b = Agent(name="agent-b", model=model, skills=[s])
    a_skills = getattr(agent_a, "skills", None)
    b_skills = getattr(agent_b, "skills", None)
    r.check(
        "两个 Agent 引用同一 Skill 对象（同 name/version）",
        a_skills is not None and b_skills is not None
        and a_skills[0].name == "boundary-analysis"
        and a_skills[0].metadata.get("version") == b_skills[0].metadata.get("version") == "1.0.0",
    )

    # 5. 必要文件读取
    content = read_reference(s, "boundary-cheatsheet.md")
    r.check("Skill 引用文件可读取且内容匹配", "[1,100]" in content, content[:40].replace("\n", " "))

    # 6. 路径安全
    r.check(
        "references 均为 basename（无 ../ 路径穿越向量）",
        all("/" not in n and not n.startswith(".") for n in s.references),
        f"refs={s.references!r}",
    )
    escape = os.path.normpath(os.path.join(s.source_path, "..", "..", ".env.dev"))
    r.check(
        "演示：越界相对路径不属于 skill 目录（授权读取边界由 VERIX 层强制）",
        not escape.startswith(os.path.normpath(s.source_path)),
    )

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "p03_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(main())
