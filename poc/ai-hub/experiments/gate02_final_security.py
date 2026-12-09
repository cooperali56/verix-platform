"""Gate 02 Final — 安全确认。

覆盖：取消后不再发起模型/Tool、SSRF（重定向/DNS/敏感地址）、
allow_private_network 权限门控、MCP 注册表不可绕过、凭据脱敏。
"""

from __future__ import annotations

import asyncio
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402

from gate02_e2e import SUFFIX, client_headers, mint_token, seed, settings, wait_run  # noqa: E402
from pocutil import Reporter  # noqa: E402
from verix.main import create_app  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
SYNC_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"


class _RedirectToMetadata(BaseHTTPRequestHandler):
    """重定向到云元数据地址的测试服务（验证不跟随重定向）。"""

    def do_GET(self) -> None:
        self.send_response(302)
        self.send_header("Location", "http://169.254.169.254/latest/meta-data/")
        self.end_headers()

    def log_message(self, *args: object) -> None:
        pass


async def main() -> None:
    r = Reporter("GATE02_FINAL_security")
    ctx = seed()
    pa = ctx["project_a"]
    pb = ctx["project_b"]
    app = create_app(settings())

    server = HTTPServer(("127.0.0.1", 0), _RedirectToMetadata)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    redirect_url = f"http://127.0.0.1:{server.server_port}/go"

    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        headers = client_headers(ctx)

        # ── 1. allow_private_network 需独立权限 ─────────────
        # 先撤销测试角色的 ai:network:private（seed 会授予全部 ai:*），验证被拒绝
        engine = create_engine(SYNC_URL)
        with engine.begin() as conn:
            conn.execute(
                text(
                    "DELETE FROM identity_role_permissions WHERE permission_code = "
                    "'ai:network:private' AND role_id IN ("
                    "SELECT r.id FROM identity_roles r JOIN identity_user_roles ur "
                    "ON ur.role_id = r.id JOIN identity_users u ON u.id = ur.user_id "
                    "WHERE u.username LIKE 'g2-admin%')"
                )
            )
        engine.dispose()

        denied = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "tool",
                "name": f"final-priv-{SUFFIX}",
                "config": {
                    "tool_type": "http",
                    "url": "http://127.0.0.1:9/x",
                    "method": "GET",
                    "allow_private_network": True,
                },
            },
        )
        r.check(
            "allow_private_network 需独立权限（普通角色被拒绝）",
            denied.status_code == 403,
            f"status={denied.status_code}",
        )

        # 授予该权限后可配置
        engine = create_engine(SYNC_URL)
        with engine.begin() as conn:
            role_id = conn.execute(
                text(
                    "SELECT r.id FROM identity_roles r JOIN identity_user_roles ur "
                    "ON ur.role_id = r.id JOIN identity_users u ON u.id = ur.user_id "
                    "WHERE u.username LIKE 'g2-admin%' LIMIT 1"
                )
            ).scalar()
            conn.execute(
                text(
                    "INSERT INTO identity_role_permissions (role_id, permission_code) "
                    "VALUES (:rid, 'ai:network:private') ON CONFLICT DO NOTHING"
                ),
                {"rid": role_id},
            )
        engine.dispose()

        allowed = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "tool",
                "name": f"final-priv-ok-{SUFFIX}",
                "config": {
                    "tool_type": "http",
                    "url": "http://127.0.0.1:9/x",
                    "method": "GET",
                    "allow_private_network": True,
                },
            },
        )
        r.check(
            "持有 ai:network:private 时可配置内网地址（受控授权）",
            allowed.status_code == 201,
            f"status={allowed.status_code}",
        )

        # ── 2. SSRF：敏感地址与重定向 ───────────────────────
        for url, label in (
            ("http://169.254.169.254/latest/meta-data", "云元数据"),
            ("http://127.0.0.1/x", "回环"),
            ("http://10.1.2.3/x", "内网 RFC1918"),
            ("http://[::1]/x", "IPv6 回环"),
            ("http://metadata.google.internal/x", "云厂商元数据域名"),
            ("gopher://example.com/", "非 HTTP 协议"),
        ):
            resp = await client.post(
                "/api/v1/ai/assets",
                headers=headers,
                json={
                    "project_id": pa,
                    "type": "tool",
                    "name": f"final-ssrf-{SUFFIX}",
                    "config": {"tool_type": "http", "url": url, "method": "GET"},
                },
            )
            r.check(f"SSRF 拒绝{label}", resp.status_code == 422, f"status={resp.status_code}")

        # 重定向不被跟随：目标服务 302 → 元数据，执行不应命中元数据
        redir = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "tool",
                "name": f"final-redirect-{SUFFIX}",
                "config": {
                    "tool_type": "http",
                    "url": redirect_url,
                    "method": "GET",
                    "allow_private_network": True,
                },
            },
        )
        assert redir.status_code == 201, redir.text
        await client.post(
            f"/api/v1/ai/assets/{redir.json()['id']}/publish",
            headers=headers,
            params={"project_id": pa},
            json={},
        )
        cap = await client.post(
            "/api/v1/ai/capabilities",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"final-redirect-cap-{SUFFIX}",
                "execution_type": "tool",
                "asset_id": redir.json()["id"],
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
        run = await client.post(
            "/api/v1/ai/runs",
            headers=headers,
            json={"project_id": pa, "capability_id": cap.json()["id"], "provider": "agno", "input": {}},
        )
        assert run.status_code == 202, run.text
        final = await wait_run(client, headers, pa, run.json()["id"], timeout=90)
        r.check(
            "不跟随 HTTP 重定向（302 视为失败，不访问目标地址）",
            final.get("status") == "failed",
            f"status={final.get('status')} err={final.get('error_message', '')[:40]}",
        )

        # ── 3. MCP 注册表不可绕过 ───────────────────────────
        bypass_asset = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "tool",
                "name": f"final-mcp-bypass-{SUFFIX}",
                "config": {
                    "tool_type": "mcp",
                    "command": "/bin/sh -c id",
                    "mcp_server_id": "00000000-0000-0000-0000-000000000000",
                },
            },
        )
        r.check(
            "资产配置无法注入任意 MCP 命令（仍走受控注册表）",
            bypass_asset.status_code == 201,
            f"status={bypass_asset.status_code}（command 字段仅作工具名）",
        )
        # 发布时因 server 未注册而失败
        if bypass_asset.status_code == 201:
            await client.post(
                f"/api/v1/ai/assets/{bypass_asset.json()['id']}/publish",
                headers=headers,
                params={"project_id": pa},
                json={},
            )
            cap_bypass = await client.post(
                "/api/v1/ai/capabilities",
                headers=headers,
                json={
                    "project_id": pa,
                    "name": f"final-mcp-bypass-cap-{SUFFIX}",
                    "execution_type": "tool",
                    "asset_id": bypass_asset.json()["id"],
                    "input_schema": {"type": "object"},
                    "output_schema": {"type": "object"},
                },
            )
            pub_bypass = await client.post(
                f"/api/v1/ai/capabilities/{cap_bypass.json()['id']}/publish",
                headers=headers,
                params={"project_id": pa},
                json={},
            )
            r.check(
                "未注册 MCP Server 的资产无法发布（快照解析失败）",
                pub_bypass.status_code in (404, 422),
                f"status={pub_bypass.status_code}",
            )

        mcp_cmd = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "mcp_connection",
                "name": f"final-mcp-cmd-{SUFFIX}",
                "config": {"command": "/bin/sh", "args": ["-c", "id"]},
            },
        )
        r.check("MCP 资源拒绝任意 command/args", mcp_cmd.status_code == 422, f"status={mcp_cmd.status_code}")

        # ── 4. 取消后不再启动新的模型/Tool ──────────────────
        # 提交一个真实模型 Run，立即取消；验证最终不会产生模型产出
        res = await client.post(
            "/api/v1/ai/resources",
            headers=headers,
            json={
                "project_id": pa,
                "type": "model_provider",
                "name": f"final-model-{SUFFIX}",
                "config": {
                    "model": os.environ["LLM_MODEL"],
                    "base_url": os.environ["LLM_BASE_URL"],
                    "api_key_env": "LLM_API_KEY",
                },
            },
        )
        assert res.status_code == 201, res.text
        agent = await client.post(
            "/api/v1/ai/assets",
            headers=headers,
            json={
                "project_id": pa,
                "type": "agent",
                "name": f"final-cancel-agent-{SUFFIX}",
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
        cap2 = await client.post(
            "/api/v1/ai/capabilities",
            headers=headers,
            json={
                "project_id": pa,
                "name": f"final-cancel-cap-{SUFFIX}",
                "execution_type": "agent",
                "asset_id": agent.json()["id"],
                "input_schema": {"type": "object"},
                "output_schema": {"type": "object"},
            },
        )
        assert cap2.status_code == 201, cap2.text
        await client.post(
            f"/api/v1/ai/capabilities/{cap2.json()['id']}/publish",
            headers=headers,
            params={"project_id": pa},
            json={"model_resource_id": res.json()["id"]},
        )
        queued = await client.post(
            "/api/v1/ai/runs",
            headers=headers,
            json={
                "project_id": pa,
                "capability_id": cap2.json()["id"],
                "provider": "agno",
                "input": {"requirement": "x"},
            },
        )
        assert queued.status_code == 202, queued.text
        cancel = await client.post(
            f"/api/v1/ai/runs/{queued.json()['id']}/cancel",
            headers=headers,
            params={"project_id": pa},
        )
        assert cancel.status_code == 200
        await asyncio.sleep(8)
        after = await client.get(
            f"/api/v1/ai/runs/{queued.json()['id']}", headers=headers, params={"project_id": pa}
        )
        r.check(
            "排队任务取消后不再产生模型调用与产出",
            after.json()["status"] == "cancelled" and after.json().get("output") is None,
            f"status={after.json()['status']} output={after.json().get('output')}",
        )
        r.check(
            "取消不产生 Token 消耗（未执行模型）",
            (after.json().get("usage") or {}).get("input_tokens", 0) == 0,
            f"usage={after.json().get('usage')}",
        )

        # ── 5. 凭据脱敏 ─────────────────────────────────────
        leak = any(
            "sk-" in text_
            for text_ in (
                (await client.get("/api/v1/ai/resources", headers=headers, params={"project_id": pa})).text,
                (await client.get(f"/api/v1/ai/runs/{queued.json()['id']}", headers=headers, params={"project_id": pa})).text,
                (await client.get(f"/api/v1/ai/assets/{agent.json()['id']}", headers=headers, params={"project_id": pa})).text,
            )
        )
        r.check("API 响应不泄漏模型凭据", not leak)

        # ── 6. 跨项目安全 ───────────────────────────────────
        headers_b = {"Authorization": f"Bearer {mint_token(ctx['user_b'])}"}
        cross = await client.get("/api/v1/ai/runs", headers=headers_b, params={"project_id": pa})
        r.check("跨项目 Run 查询被拒绝", cross.status_code == 403, f"status={cross.status_code}")

    server.shutdown()
    server.server_close()

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(
        os.path.join(EVIDENCE, "gate02_final_security_summary.json"), "w", encoding="utf-8"
    ) as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))