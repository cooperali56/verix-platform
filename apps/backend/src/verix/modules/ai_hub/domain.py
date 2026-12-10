"""AI Hub 领域规则：资产配置校验、版本/发布规则、Skill 导入路径安全。"""

from __future__ import annotations

import ipaddress
import re
from typing import Any, cast
from urllib.parse import urlsplit

from .contracts import InvalidConfiguration, ScriptExecutionDenied
from .models import AssetStatus, AssetType, ExecutionType, ResourceType

# 每类资产的 config 允许的键（白名单），防止未知键混入快照
ASSET_CONFIG_KEYS: dict[str, set[str]] = {
    AssetType.AGENT: {"instructions", "model_resource_id", "tools", "skills", "output_schema"},
    AssetType.SKILL: {
        "instructions",
        "references",
        "scripts",
        "allowed_tools",
        "license",
        "metadata",
    },
    AssetType.TOOL: {
        "tool_type",
        "url",
        "method",
        "headers",
        "input_schema",
        "output_schema",
        "command",
        "mcp_server_id",
        "allow_private_network",
    },
    AssetType.WORKFLOW: {"steps", "input_schema", "output_schema"},
    AssetType.PROMPT: {"template", "variables", "output_schema"},
    AssetType.KNOWLEDGE_BASE: {"source_type", "source_ref", "metadata"},
}

# 脚本类资产允许保存，但执行状态必须标记不可用
TOOL_TYPES = {"http", "mcp", "native", "script"}

_IDENTIFIER = re.compile(r"^[a-z][a-z0-9._-]{1,63}$")


def validate_identifier(value: str) -> str:
    if not _IDENTIFIER.fullmatch(value):
        raise InvalidConfiguration(f"非法资产标识: {value!r}")
    return value


def validate_asset_config(asset_type: str, config: dict[str, Any]) -> dict[str, Any]:
    allowed = ASSET_CONFIG_KEYS.get(asset_type)
    if allowed is None:
        raise InvalidConfiguration(f"未知资产类型: {asset_type}")
    unknown = set(config) - allowed
    if unknown:
        raise InvalidConfiguration(f"资产配置含未知键: {sorted(unknown)}")
    if asset_type == AssetType.TOOL:
        tool_type = config.get("tool_type")
        if tool_type not in TOOL_TYPES:
            raise InvalidConfiguration(f"非法工具类型: {tool_type!r}")
        if tool_type == "script":
            # 脚本类工具允许保存，但禁止执行（沙箱延期）
            raise ScriptExecutionDenied("脚本类 Tool 不可执行：不可信代码执行已禁用（沙箱延期）")
        if tool_type == "http":
            if not config.get("url"):
                raise InvalidConfiguration("HTTP Tool 缺少 url")
            if not config.get("method"):
                raise InvalidConfiguration("HTTP Tool 缺少 method")
            validate_http_url(
                str(config["url"]),
                allow_private_network=bool(config.get("allow_private_network")),
            )
        if tool_type == "mcp":
            if not config.get("mcp_server_id"):
                raise InvalidConfiguration("MCP Tool 缺少 mcp_server_id")
            if not config.get("command"):
                raise InvalidConfiguration("MCP Tool 缺少工具名 command")
    if asset_type == AssetType.AGENT:
        instructions = config.get("instructions")
        if not isinstance(instructions, str) or not instructions.strip():
            raise InvalidConfiguration("Agent 缺少 instructions")
    if asset_type == AssetType.PROMPT:
        if not config.get("template"):
            raise InvalidConfiguration("Prompt 缺少 template")
    if asset_type == AssetType.SKILL:
        for group in ("references", "scripts"):
            files = config.get(group)
            if files is None:
                continue
            if not isinstance(files, dict):
                raise InvalidConfiguration(f"Skill {group} 必须为映射对象")
            for filename in cast(dict[Any, Any], files):
                safe_skill_path(str(filename))
    return config


def validate_execution_type(value: str) -> str:
    if value not in {e.value for e in ExecutionType}:
        raise InvalidConfiguration(f"非法执行类型: {value!r}")
    return value


def validate_resource_type(value: str) -> str:
    if value not in {e.value for e in ResourceType}:
        raise InvalidConfiguration(f"非法资源类型: {value!r}")
    return value


def validate_asset_status(value: str) -> str:
    if value not in {e.value for e in AssetStatus}:
        raise InvalidConfiguration(f"非法状态值: {value!r}")
    return value


# 安全的相对路径片段（拒绝路径穿越）
_SAFE_SEGMENT = re.compile(r"^[A-Za-z0-9._-]+$")


def safe_skill_path(name: str) -> str:
    """校验 Skill 包内文件名为安全 basename（无 ../、无绝对路径、无分隔符）。"""
    if not _SAFE_SEGMENT.fullmatch(name) or name in {".", ".."}:
        raise InvalidConfiguration(f"非法 Skill 文件路径: {name!r}")
    return name


# ---------------------------------------------------------------------------
# HTTP 出站 SSRF 防护
# ---------------------------------------------------------------------------

_BLOCKED_HOSTNAMES = {
    "metadata.google.internal",
    "metadata",
    "instance-data",
    "localhost",
    "localhost.localdomain",
    "ip6-localhost",
    "ip6-loopback",
}

_BLOCKED_SCHEMES = {"file", "ftp", "gopher", "data", "javascript", "jar"}


def _resolve_host_addresses(host: str) -> list[ipaddress.IPv4Address | ipaddress.IPv6Address]:
    """尽力解析主机名；解析失败返回空列表（由调用方决定放行）。"""
    import socket

    try:
        infos = socket.getaddrinfo(host, None)
    except OSError:
        return []
    addresses: list[ipaddress.IPv4Address | ipaddress.IPv6Address] = []
    for info in infos:
        candidate = info[4][0]
        try:
            addresses.append(ipaddress.ip_address(candidate))
        except ValueError:
            continue
    return addresses


def _is_private_host(host: str) -> bool:
    normalized = host.strip("[]").lower()
    if normalized in _BLOCKED_HOSTNAMES or normalized.endswith(".localhost"):
        return True
    try:
        address = ipaddress.ip_address(normalized)
    except ValueError:
        # 域名：尽力解析并检查，防止 localhost 别名与内网域名绕过
        return any(_is_private_address(item) for item in _resolve_host_addresses(normalized))
    return _is_private_address(address)


def _is_private_address(address: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    return bool(
        address.is_private
        or address.is_loopback
        or address.is_link_local
        or address.is_reserved
        or address.is_multicast
        or address.is_unspecified
    )


def validate_http_url(url: str, *, allow_private_network: bool = False) -> str:
    """校验 HTTP Tool / 连接 URL，默认拒绝内网、回环与云元数据地址。"""
    parts = urlsplit(url)
    if parts.scheme not in {"http", "https"}:
        raise InvalidConfiguration(f"不允许的 URL 协议: {parts.scheme or '(空)'}")
    if parts.scheme in _BLOCKED_SCHEMES:
        raise InvalidConfiguration("不允许的 URL 协议")
    if parts.username or parts.password:
        raise InvalidConfiguration("URL 不得包含凭据")
    host = parts.hostname
    if not host:
        raise InvalidConfiguration("URL 缺少主机")
    if not allow_private_network and _is_private_host(host):
        raise InvalidConfiguration(
            "默认禁止访问内网/回环/元数据地址（需显式 allow_private_network）"
        )
    return url
