"""受控 MCP Server 注册表。

用户只能通过已注册的 server 名称引用 MCP 连接，禁止在 API 中提交任意
command/args —— 否则等价于任意宿主机命令执行（沙箱绕过）。
运维通过环境变量登记额外 server，而非用户请求。
"""

from __future__ import annotations

import json
import os
from dataclasses import dataclass
from typing import Any, cast

from .contracts import InvalidConfiguration


@dataclass(frozen=True, slots=True)
class McpServer:
    name: str
    transport: str
    command: str | None = None
    args: tuple[str, ...] = ()
    url: str | None = None
    description: str = ""


_SERVERS: dict[str, McpServer] = {}


def register(server: McpServer) -> None:
    _SERVERS[server.name] = server


def get(name: str) -> McpServer:
    server = _SERVERS.get(name)
    if server is None:
        raise InvalidConfiguration(f"未注册的 MCP Server: {name}")
    return server


def names() -> set[str]:
    return set(_SERVERS)


def resolve(config: dict[str, Any]) -> McpServer:
    """解析资源中的 MCP 配置：只接受已注册名称，拒绝任意命令。"""
    if "command" in config or "args" in config:
        raise InvalidConfiguration("MCP 连接必须引用已注册 server，禁止提交 command/args")
    name = config.get("server")
    if not isinstance(name, str) or not name:
        raise InvalidConfiguration("MCP 连接缺少 server")
    return get(name)


def load_from_environment() -> None:
    """从环境变量加载运维登记的 MCP server（JSON，仅可信运维配置）。"""
    raw = os.environ.get("VERIX_MCP_SERVERS")
    if not raw:
        return
    try:
        entries: Any = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise InvalidConfiguration("VERIX_MCP_SERVERS 不是合法 JSON") from exc
    if not isinstance(entries, list):
        raise InvalidConfiguration("VERIX_MCP_SERVERS 必须是数组")
    for entry in cast(list[Any], entries):
        if not isinstance(entry, dict):
            continue
        spec = cast(dict[str, Any], entry)
        name = str(spec.get("name") or "")
        if not name:
            continue
        raw_args: Any = spec.get("args") or []
        args: list[str] = (
            [str(a) for a in cast(list[Any], raw_args)] if isinstance(raw_args, list) else []
        )
        register(
            McpServer(
                name=name,
                transport=str(spec.get("transport") or "stdio"),
                command=str(spec["command"]) if spec.get("command") else None,
                args=tuple(args),
                url=str(spec["url"]) if spec.get("url") else None,
                description=str(spec.get("description") or ""),
            )
        )
