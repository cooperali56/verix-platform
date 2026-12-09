"""AI Hub 模块：资产、Capability、资源与 Runtime 执行。"""

from . import (
    api,
    application,
    contracts,
    domain,
    models,
    native_tools,
    providers,
    registry,
    runtime,
)
from .mcp_registry import load_from_environment
from .native_tools import register_native_tools

# 受控原生 Tool 在模块加载时注册，Worker 与 API 进程一致可用。
register_native_tools()
load_from_environment()

__all__ = [
    "api",
    "application",
    "contracts",
    "domain",
    "models",
    "mcp_registry",
    "native_tools",
    "providers",
    "registry",
    "runtime",
]
