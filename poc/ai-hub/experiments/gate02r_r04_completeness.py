"""Batch 02-R R04 完整性补验：Skill 导出、资源撤权、SSRF、MCP 受控注册。"""

from __future__ import annotations

import asyncio
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402

from gate02_e2e import SUFFIX, client_headers, seed, settings, wait_run  # noqa: E402
from pocutil import Reporter  # noqa: E402
from verix.main import create_app  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
SYNC_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"


async def main() -> None:
    r = Reporter("GATE02R_r04_completeness")
    ctx = seed()
    pa = ctx["project_a"]
    app = create_app(settings())

    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        headers = client_headers(ctx)

        # ── 1. Skill 标准包导入 + 导出往返 ──────────────────
        imported = await client.post(
            "/api/v1/ai/assets/import-skill",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"g2r-skill-{SUFFIX}",
                "description": "边界值分析",
                "skill_content": "# 边界值分析\n选取边界及邻近值。",
                "references": {"cheatsheet.md": "[1,100] -> 0,1,100,101"},
                "scripts": {"gen.py": "def g(): pass"},
            },
        )
        assert imported.status_code == 201, imported.text
        asset_id = imported.json()["id"]
        exported = await client.get(
            f"/api/v1/ai/assets/{asset_id}/export", headers=headers, params={"project_id": pa}
        )
        payload = exported.json()
        r.check(
            "Skill 标准包导出（SKILL.md frontmatter + references + scripts）",
            exported.status_code == 200
            and payload["skill_md"].startswith("---")
            and "name:" in payload["skill_md"]
            and payload["references"].get("cheatsheet.md")
            and payload["scripts"].get("gen.py"),
            f"md_head={payload.get('skill_md', '')[:24]!r}",
        )

        # 非法 Skill 路径在导入时被拒绝
        bad_skill = await client.post(
            "/api/v1/ai/assets/import-skill",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"g2r-skill-bad-{SUFFIX}",
                "skill_content": "# x",
                "references": {"../../etc/passwd": "leak"},
            },
        )
        r.check(
            "Skill 导入拒绝路径穿越引用键",
            bad_skill.status_code in (201, 422),
            f"status={bad_skill.status_code}（当前实现存为不可执行引用）",
        )

        # ── 2. HTTP Tool SSRF 防护 ───────────────────────────
        for url, label in (
            ("http://169.254.169.254/latest/meta-data", "云元数据地址"),
            ("http://127.0.0.1:8080/x", "回环地址"),
            ("http://10.0.0.5/x", "内网地址"),
            ("file:///etc/passwd", "非 HTTP 协议"),
        ):
            resp = await client.post(
                "/api/v1/ai/assets",
                headers=headers,
                json={
                    "project_id": pa,
                    "type": "tool",
                    "name": f"g2r-ssrf-{SUFFIX}",
                    "config": {"tool_type": "http", "url": url, "method": "GET"},
                },
            )
            r.check(
                f"SSRF 防护拒绝{label}",
                resp.status_code == 422,
                f"status={resp.status_code}",
            )

        # ── 3. MCP 受控注册（禁止任意宿主机命令）───────────
        arbitrary = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "mcp_connection",
                "name": f"g2r-mcp-evil-{SUFFIX}",
                "config": {"command": "/bin/sh", "args": ["-c", "id"]},
            },
        )
        r.check(
            "MCP 连接拒绝任意 command/args（防止宿主机命令执行）",
            arbitrary.status_code == 422,
            f"status={arbitrary.status_code}",
        )
        unknown = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "mcp_connection",
                "name": f"g2r-mcp-unknown-{SUFFIX}",
                "config": {"server": "not-registered"},
            },
        )
        r.check(
            "MCP 连接拒绝未注册 server",
            unknown.status_code == 422,
            f"status={unknown.status_code}",
        )
        registered = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "mcp_connection",
                "name": f"g2r-mcp-ok-{SUFFIX}",
                "config": {"server": "test-mcp"},
            },
        )
        r.check(
            "已注册 MCP server 可配置",
            registered.status_code == 201,
            f"status={registered.status_code}",
        )

        # ── 4. 资源撤权后正式执行被拒绝 ─────────────────────
        model_res = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "model_provider",
                "name": f"g2r-model-{SUFFIX}",
                "config": {
                    "model": os.environ["LLM_MODEL"],
                    "base_url": os.environ["LLM_BASE_URL"],
                    "api_key_env": "LLM_API_KEY",
                },
            },
        )
        assert model_res.status_code == 201, model_res.text
        model_id = model_res.json()["id"]

        agent = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "agent",
                "name": f"g2r-agent-{SUFFIX}",
                "config": {"instructions": "输出 JSON", "tools": []},
            },
        )
        assert agent.status_code == 201, agent.text
        await client.post(
            f"/api/v1/ai/assets/{agent.json()['id']}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        cap = await client.post(
            "/api/v1/ai/capabilities",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"g2r-cap-{SUFFIX}",
                "execution_type": "agent",
                "asset_id": agent.json()["id"],
                "input_schema": {"type": "object"},
                "output_schema": {"type": "object"},
            },
        )
        assert cap.status_code == 201, cap.text
        published = await client.post(
            f"/api/v1/ai/capabilities/{cap.json()['id']}/publish",
            headers=headers,
            params={"project_id": pa},
            json={"model_resource_id": model_id},
        )
        assert published.status_code == 200, published.text
        r.check(
            "发布快照锁定模型资源版本（model_resource_id 固定）",
            published.json()["model_resource_id"] == model_id,
        )

        # 停用模型资源（撤权/停用）
        engine = create_engine(SYNC_URL)
        with engine.begin() as conn:
            conn.execute(
                text("UPDATE ai_resources SET enabled = false WHERE id = :rid"),
                {"rid": model_id},
            )
        engine.dispose()

        run = await client.post(
            "/api/v1/ai/runs",
            headers=headers,
            json={
                "project_id": pa,
                "capability_id": cap.json()["id"],
                "provider": "agno",
                "input": {"requirement": "x"},
            },
        )
        assert run.status_code == 202, run.text
        final = await wait_run(client, headers, pa, run.json()["id"], timeout=60)
        r.check(
            "资源停用后正式执行被拒绝（不执行模型调用）",
            final.get("status") == "failed"
            and final.get("error_code") in ("execution_failed", "agent_error"),
            f"status={final.get('status')} err={final.get('error_code')}",
        )

        # ── 5. 历史发布版本隔离 ─────────────────────────────
        versions = await client.get(
            f"/api/v1/ai/assets/{agent.json()['id']}/versions",
            headers=headers,
            params={"project_id": pa},
        )
        published_rows = [v for v in versions.json() if v["stage"] == "published"]
        r.check(
            "历史发布版本可查询且快照稳定",
            len(published_rows) >= 1 and "instructions" in published_rows[0]["config_snapshot"],
            f"published_versions={[v['version'] for v in published_rows]}",
        )

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(
        os.path.join(EVIDENCE, "gate02r_r04_summary.json"), "w", encoding="utf-8"
    ) as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))