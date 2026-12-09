"""AI Hub 模块：资产、Capability、资源、Runtime、Builder 与业务集成。"""

from . import (
    api,
    application,
    builder,
    builder_api,
    builder_tools,
    contracts,
    domain,
    integration,
    mcp_registry,
    models,
    native_tools,
    providers,
    registry,
    runtime,
    scene_catalog,
    scenes,
)
from .mcp_registry import load_from_environment
from .native_tools import register_native_tools

# 受控原生 Tool 在模块加载时注册，Worker 与 API 进程一致可用。
register_native_tools()
load_from_environment()

__all__ = [
    "api",
    "application",
    "builder",
    "builder_api",
    "builder_tools",
    "contracts",
    "domain",
    "integration",
    "mcp_registry",
    "models",
    "native_tools",
    "providers",
    "registry",
    "runtime",
    "scene_catalog",
    "scenes",
]
