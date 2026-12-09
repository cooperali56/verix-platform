"""P04 动态 Tool / 内部 MCP：函数工具 Schema、配置驱动 HTTP Tool、stdio MCP 发现与调用。"""
from __future__ import annotations

import asyncio
import json
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import httpx

from agno.tools import tool
from agno.tools.mcp import MCPTools

from pocutil import Reporter

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
PY = os.path.join(os.path.dirname(__file__), "..", ".venv", "bin", "python")
MCP_SERVER = os.path.join(os.path.dirname(__file__), "..", "fixtures", "mcp_server.py")


# ---------------------------------------------------------------------------
# Part 2: 受控本地 HTTP 测试服务（无害）
# ---------------------------------------------------------------------------
class _Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        if self.path == "/api/health":
            self._send({"status": "ok"})
        else:
            self._send({"error": "not found"}, 404)

    def do_POST(self) -> None:
        if self.path == "/api/add":
            length = int(self.headers.get("Content-Length", 0))
            body = json.loads(self.rfile.read(length) or b"{}")
            a, b = body.get("a"), body.get("b")
            if not isinstance(a, int) or not isinstance(b, int):
                self._send({"error": "invalid input"}, 422)
                return
            self._send({"result": a + b})
        else:
            self._send({"error": "not found"}, 404)

    def _send(self, data: dict, code: int = 200) -> None:
        payload = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, *args: object) -> None:  # 静默
        pass


def start_http_server() -> tuple[HTTPServer, str]:
    server = HTTPServer(("127.0.0.1", 0), _Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, f"http://127.0.0.1:{server.server_port}"


@tool(description="调用受控测试服务的加法接口")
def http_add(url: str, a: int, b: int) -> str:
    """POST {url}/api/add，返回结构化结果。"""
    with httpx.Client(timeout=5, trust_env=False) as client:
        resp = client.post(f"{url}/api/add", json={"a": a, "b": b})
        resp.raise_for_status()
        return resp.text


@tool(description="查询受控测试服务健康状态")
def http_health(url: str) -> str:
    """GET {url}/api/health。"""
    with httpx.Client(timeout=5, trust_env=False) as client:
        resp = client.get(f"{url}/api/health")
        resp.raise_for_status()
        return resp.text


def main() -> None:
    r = Reporter("P04_dynamic_tool_and_mcp")

    # ---- Part 1: 函数工具参数 Schema + 无效输入拒绝 ----
    @tool(description="两个整数相加")
    def local_add(a: int, b: int) -> int:
        """Add two integers."""
        return a + b

    schema = local_add.parameters
    r.check(
        "函数工具自动生成参数 Schema（Pydantic）",
        isinstance(schema, dict) and schema.get("properties") and {"a", "b"} <= set(schema["properties"]),
        f"schema={schema!r}",
    )
    r.check(
        "函数工具结构化返回（entrypoint 直接调用）",
        local_add.entrypoint(2, 3) == 5,
    )
    invalid_rejected = False
    try:
        local_add.entrypoint("x", 3)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        invalid_rejected = True
    r.check("无效输入被拒绝（类型不匹配抛出）", invalid_rejected)

    # ---- Part 2: 配置驱动 HTTP Tool 真实调用 ----
    server, base_url = start_http_server()
    try:
        ok = json.loads(http_add.entrypoint(base_url, 4, 5))
        r.check("HTTP Tool 真实调用返回结构化结果", ok.get("result") == 9, f"{ok!r}")
        health = json.loads(http_health.entrypoint(base_url))
        r.check("HTTP Tool GET 路径真实协议", health.get("status") == "ok", f"{health!r}")
        # 无效输入 -> 客户端 Pydantic 校验拦截（在发起 HTTP 前拒绝）
        rejected = False
        try:
            http_add.entrypoint(base_url, "bad", 5)  # type: ignore[arg-type]
        except Exception as e:  # noqa: BLE001
            rejected = type(e).__name__ == "ValidationError"
        r.check("HTTP Tool 无效输入在客户端被 Schema 校验拒绝", rejected, "Pydantic ValidationError")
    finally:
        server.shutdown()
        server.server_close()

    # ---- Part 3: 内部 MCP（stdio）发现 + 调用 ----
    async def mcp_part() -> None:
        from mcp.client.stdio import StdioServerParameters

        params = StdioServerParameters(command=PY, args=[MCP_SERVER])
        tools = MCPTools(server_params=params, name="verix-test-mcp")
        try:
            await tools.connect()
            await tools.initialize()
            funcs = tools.get_functions() or {}
            names = set(funcs.keys())
            r.check("MCP stdio 连接并发现工具", {"echo", "add"} <= names, f"names={names}")
            add_fn = funcs.get("add")
            r.check(
                "MCP 工具携带参数 Schema",
                add_fn is not None and getattr(add_fn, "parameters", None) is not None,
                f"params={getattr(add_fn, 'parameters', None) if add_fn else None}",
            )
            # 实际调用 MCP add 工具（entrypoint 为 async call_tool，返回 ToolResult）
            result = await add_fn.entrypoint(a=7, b=8)
            meta = getattr(result, "metadata", None) or {}
            sc = meta.get("structured_content") if isinstance(meta, dict) else None
            r.check(
                "MCP 工具真实调用返回结果（content/结构化结果）",
                getattr(result, "content", None) == "15" or (sc is not None and sc.get("result") == 15),
                f"content={getattr(result, 'content', None)!r} structured={sc!r}",
            )
        finally:
            await tools.close()

    asyncio.run(mcp_part())

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "p04_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(main())
