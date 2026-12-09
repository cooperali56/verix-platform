"""Gate 02 补充验证：HTTP Tool、内部 MCP Tool、Skill 依赖版本锁定。"""

from __future__ import annotations

import asyncio
import json
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402

from gate02_e2e import (  # noqa: E402
    LLM_MODEL,
    SUFFIX,
    client_headers,
    mint_token,
    seed,
    settings,
    wait_run,
)
from pocutil import Reporter  # noqa: E402
from verix.main import create_app  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
MCP_SERVER = os.path.join(os.path.dirname(__file__), "..", "fixtures", "mcp_server.py")
PY = os.path.join(os.path.dirname(__file__), "..", ".venv", "bin", "python")


class _Handler(BaseHTTPRequestHandler):
    def do_POST(self) -> None:
        length = int(self.headers.get("Content-Length", 0))
        body = json.loads(self.rfile.read(length) or b"{}")
        a, b = body.get("a"), body.get("b")
        if not isinstance(a, int) or not isinstance(b, int):
            self._send({"error": "invalid"}, 422)
            return
        self._send({"sum": a + b})

    def _send(self, data: dict, code: int = 200) -> None:
        payload = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, *args: object) -> None:
        pass


async def main() -> None:
    r = Reporter("GATE02_supplement_tools_skills")
    ctx = seed()
    pa = ctx["project_a"]
    app = create_app(settings())

    server = HTTPServer(("127.0.0.1", 0), _Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    http_url = f"http://127.0.0.1:{server.server_port}/add"

    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        headers = client_headers(ctx)

        # ── 1. HTTP Tool 真实执行 ────────────────────────────
        tool = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "tool",
                "name": f"g2-http-tool-{SUFFIX}",
                "config": {
                    "tool_type": "http",
                    "url": http_url,
                    "method": "POST",
                    "allow_private_network": True,
                },
            },
        )
        assert tool.status_code == 201, tool.text
        await client.post(
            f"/api/v1/ai/assets/{tool.json()['id']}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        cap = await client.post(
            "/api/v1/ai/capabilities",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"g2-cap-http-{SUFFIX}",
                "execution_type": "tool",
                "asset_id": tool.json()["id"],
                "input_schema": {"type": "object"},
                "output_schema": {"type": "object"},
            },
        )
        assert cap.status_code == 201, cap.text
        await client.post(
            f"/api/v1/ai/capabilities/{cap.json()['id']}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        submit = await client.post(
            "/api/v1/ai/runs",
            headers=headers,
            json={
                "project_id": pa,
                "capability_id": cap.json()["id"],
                "provider": "agno",
                "input": {"a": 17, "b": 25},
            },
        )
        assert submit.status_code == 202, submit.text
        final = await wait_run(client, headers, pa, submit.json()["id"])
        r.check(
            "配置驱动 HTTP Tool 经真实 Worker 执行并返回结构化结果",
            final.get("status") == "succeeded" and (final.get("output") or {}).get("sum") == 42,
            f"status={final.get('status')} output={final.get('output')}",
        )

        # ── 2. 内部 MCP Tool（stdio）────────────────────────
        mcp_res = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "mcp_connection",
                "name": f"g2-mcp-{SUFFIX}",
                "config": {"server": "test-mcp"},
            },
        )
        assert mcp_res.status_code == 201, mcp_res.text
        mcp_id = mcp_res.json()["id"]

        mcp_tool = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "tool",
                "name": f"g2-mcp-tool-{SUFFIX}",
                "config": {"tool_type": "mcp", "mcp_server_id": mcp_id, "command": "add"},
            },
        )
        assert mcp_tool.status_code == 201, mcp_tool.text
        await client.post(
            f"/api/v1/ai/assets/{mcp_tool.json()['id']}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        mcp_cap = await client.post(
            "/api/v1/ai/capabilities",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"g2-cap-mcp-{SUFFIX}",
                "execution_type": "tool",
                "asset_id": mcp_tool.json()["id"],
                "input_schema": {"type": "object"},
                "output_schema": {"type": "object"},
            },
        )
        assert mcp_cap.status_code == 201, mcp_cap.text
        mcp_pub = await client.post(
            f"/api/v1/ai/capabilities/{mcp_cap.json()['id']}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        assert mcp_pub.status_code == 200, mcp_pub.text
        r.check(
            "MCP 连接在 Capability 发布快照中被锁定",
            mcp_id in json.dumps(mcp_pub.json().get("dependencies", {})),
            f"deps_keys={sorted((mcp_pub.json().get('dependencies') or {}).keys())}",
        )

        mcp_submit = await client.post(
            "/api/v1/ai/runs",
            headers=headers,
            json={
                "project_id": pa,
                "capability_id": mcp_cap.json()["id"],
                "provider": "agno",
                "input": {"a": 40, "b": 2},
            },
        )
        assert mcp_submit.status_code == 202, mcp_submit.text
        mcp_final = await wait_run(client, headers, pa, mcp_submit.json()["id"])
        r.check(
            "内部 MCP Tool 经真实协议连接并调用成功",
            mcp_final.get("status") == "succeeded"
            and (mcp_final.get("output") or {}).get("result") == 42,
            f"status={mcp_final.get('status')} output={mcp_final.get('output')} err={mcp_final.get('error_message')}",
        )

        # ── 3. Skill 依赖版本锁定 ────────────────────────────
        skill = await client.post(
            "/api/v1/ai/assets/import-skill",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"g2-skill-{SUFFIX}",
                "skill_content": "# 边界值分析\n选取边界及邻近值。",
                "references": {"cheatsheet.md": "[1,100] -> 0,1,100,101"},
            },
        )
        assert skill.status_code == 201, skill.text
        skill_id = skill.json()["id"]
        skill_pub = await client.post(
            f"/api/v1/ai/assets/{skill_id}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        assert skill_pub.status_code == 200, skill_pub.text
        skill_version = skill_pub.json()["version"]

        # 两个 Agent 引用同一 Skill 版本
        agent_ids = []
        for index in (1, 2):
            agent = await client.post(
                "/api/v1/ai/assets",
                headers=headers,
                json={
                    "project_id": pa,
                    "type": "agent",
                    "name": f"g2-agent-skill-{index}-{SUFFIX}",
                    "config": {
                        "instructions": f"Agent {index} 使用边界值分析法",
                        "skills": [{"asset_id": skill_id}],
                    },
                },
            )
            assert agent.status_code == 201, agent.text
            agent_ids.append(agent.json()["id"])
            await client.post(
                f"/api/v1/ai/assets/{agent.json()['id']}/publish",
                headers=headers,
                params={"project_id": pa},
                json={},
            )

        locked: list[int] = []
        for index, agent_id in enumerate(agent_ids, start=1):
            cap_x = await client.post(
                "/api/v1/ai/capabilities",
                headers=headers,
                json={
                    "project_id": pa,
                    "name": f"g2-cap-skill-{index}-{SUFFIX}",
                    "execution_type": "agent",
                    "asset_id": agent_id,
                    "input_schema": {"type": "object"},
                    "output_schema": {"type": "object"},
                },
            )
            assert cap_x.status_code == 201, cap_x.text
            pub_x = await client.post(
                f"/api/v1/ai/capabilities/{cap_x.json()['id']}/publish",
                headers=headers,
                params={"project_id": pa},
                json={},
            )
            assert pub_x.status_code == 200, pub_x.text
            skills = (pub_x.json().get("dependencies") or {}).get("skills") or []
            assert skills, pub_x.text
            locked.append(int(skills[0]["version"]))

        r.check(
            "两个 Agent 复用同一 Skill 版本（发布快照锁定同一版本号）",
            len(locked) == 2 and locked[0] == locked[1] == skill_version,
            f"locked={locked} skill_published={skill_version}",
        )

        # 修改 Skill 草稿不影响已发布快照
        await client.put(
            f"/api/v1/ai/assets/{skill_id}/draft",
            headers=headers,
            params={"project_id": pa},
            json={"config": {"instructions": "# 被修改的草稿", "references": {}, "scripts": {}}},
        )
        versions = await client.get(
            f"/api/v1/ai/assets/{skill_id}/versions",
            headers=headers,
            params={"project_id": pa},
        )
        published_snapshot = next(
            v for v in versions.json() if v["version"] == skill_version
        )
        r.check(
            "Skill 草稿修改不污染已发布版本快照",
            "边界值分析" in published_snapshot["config_snapshot"]["instructions"],
        )

        # 未发布依赖阻止发布
        orphan_agent = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "agent",
                "name": f"g2-agent-orphan-{SUFFIX}",
                "config": {"instructions": "x", "skills": [{"asset_id": skill_id}]},
            },
        )
        assert orphan_agent.status_code == 201, orphan_agent.text
        await client.post(
            f"/api/v1/ai/assets/{orphan_agent.json()['id']}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        # 新建一个未发布的 Skill 引用
        unpublished_skill = await client.post(
            "/api/v1/ai/assets/import-skill",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"g2-skill-unpub-{SUFFIX}",
                "skill_content": "# 未发布",
            },
        )
        assert unpublished_skill.status_code == 201
        bad_agent = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "agent",
                "name": f"g2-agent-baddep-{SUFFIX}",
                "config": {
                    "instructions": "x",
                    "skills": [{"asset_id": unpublished_skill.json()["id"]}],
                },
            },
        )
        assert bad_agent.status_code == 201
        await client.post(
            f"/api/v1/ai/assets/{bad_agent.json()['id']}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        bad_cap = await client.post(
            "/api/v1/ai/capabilities",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"g2-cap-baddep-{SUFFIX}",
                "execution_type": "agent",
                "asset_id": bad_agent.json()["id"],
                "input_schema": {"type": "object"},
                "output_schema": {"type": "object"},
            },
        )
        bad_pub = await client.post(
            f"/api/v1/ai/capabilities/{bad_cap.json()['id']}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        r.check(
            "依赖未发布时 Capability 发布被拒绝",
            bad_pub.status_code == 422,
            f"status={bad_pub.status_code}",
        )

    server.shutdown()
    server.server_close()

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "gate02_supplement_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))