"""AI Hub 公开入口：供组装层与其他模块引用的稳定契约。"""

from .application import AssetService, CapabilityService, ResourceService, RunService
from .contracts import (
    Asset,
    AssetMissing,
    AssetVersion,
    Capability,
    CapabilityMissing,
    CapabilityVersion,
    DependencyUnresolved,
    ExecutionRequest,
    ExecutionResult,
    InvalidConfiguration,
    NotPublished,
    Resource,
    ResourceMissing,
    Run,
    RunMissing,
    RuntimeProvider,
    ScriptExecutionDenied,
)
from .runtime import execute_ai_run, get_provider

__all__ = [
    "Asset",
    "AssetMissing",
    "AssetService",
    "AssetVersion",
    "Capability",
    "CapabilityMissing",
    "CapabilityService",
    "CapabilityVersion",
    "DependencyUnresolved",
    "ExecutionRequest",
    "ExecutionResult",
    "InvalidConfiguration",
    "NotPublished",
    "Resource",
    "ResourceMissing",
    "ResourceService",
    "Run",
    "RunMissing",
    "RunService",
    "RuntimeProvider",
    "ScriptExecutionDenied",
    "execute_ai_run",
    "get_provider",
]
