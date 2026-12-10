"""AI Hub 传输无关契约：领域 DTO、异常与 Runtime Provider 协议。"""

from collections.abc import AsyncIterator, Awaitable
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Protocol, runtime_checkable
from uuid import UUID

# ---------------------------------------------------------------------------
# 领域 DTO
# ---------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class Asset:
    id: UUID
    business_number: str
    project_id: UUID
    owner_id: UUID
    type: str
    name: str
    description: str | None
    tags: dict[str, Any]
    status: str
    enabled: bool
    config: dict[str, Any]
    created_at: datetime
    updated_at: datetime


@dataclass(frozen=True, slots=True)
class AssetVersion:
    id: UUID
    asset_id: UUID
    version: int
    stage: str
    config_snapshot: dict[str, Any]
    notes: str | None
    created_at: datetime


@dataclass(frozen=True, slots=True)
class Capability:
    id: UUID
    business_number: str
    project_id: UUID
    owner_id: UUID
    name: str
    description: str | None
    execution_type: str
    input_schema: dict[str, Any]
    output_schema: dict[str, Any]
    asset_id: UUID | None
    status: str
    enabled: bool
    created_at: datetime
    updated_at: datetime


@dataclass(frozen=True, slots=True)
class CapabilityVersion:
    id: UUID
    capability_id: UUID
    version: int
    stage: str
    execution_type: str
    asset_id: UUID | None
    asset_version: int | None
    model_resource_id: UUID | None
    dependencies: dict[str, Any]
    input_schema: dict[str, Any]
    output_schema: dict[str, Any]
    created_at: datetime


@dataclass(frozen=True, slots=True)
class Resource:
    id: UUID
    business_number: str
    project_id: UUID
    owner_id: UUID
    type: str
    name: str
    description: str | None
    config: dict[str, Any]
    enabled: bool
    created_at: datetime
    updated_at: datetime


@dataclass(frozen=True, slots=True)
class ResourceTestResult:
    ok: bool
    status_code: int | None
    latency_ms: int
    detail: str


@dataclass(frozen=True, slots=True)
class Run:
    id: UUID
    business_number: str
    project_id: UUID
    actor_id: UUID | None
    capability_id: UUID
    capability_version: int
    provider: str
    status: str
    input: dict[str, Any]
    output: dict[str, Any] | None
    error_code: str | None
    error_message: str | None
    usage: dict[str, Any] | None
    trace_id: str | None
    task_run_id: UUID | None
    idempotency_key: UUID | None
    created_at: datetime
    updated_at: datetime


# ---------------------------------------------------------------------------
# 异常
# ---------------------------------------------------------------------------


class AiHubError(Exception):
    pass


class AssetMissing(AiHubError):
    pass


class VersionMissing(AiHubError):
    pass


class CapabilityMissing(AiHubError):
    pass


class ResourceMissing(AiHubError):
    pass


class RunMissing(AiHubError):
    pass


class NotPublished(AiHubError):
    pass


class ResourceConflict(AiHubError):
    pass


class DependencyUnresolved(AiHubError):
    pass


class InvalidConfiguration(AiHubError):
    pass


class ScriptExecutionDenied(AiHubError):
    pass


# ---------------------------------------------------------------------------
# Runtime Provider 契约（业务侧不依赖 Agno 类型）
# ---------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class ResolvedExecution:
    """解析后的正式执行快照：已锁定资产/依赖/模型，供 Provider 执行。"""

    execution_type: str
    capability_id: UUID
    capability_version: int
    asset: dict[str, Any] | None
    asset_version: int | None
    dependencies: dict[str, Any] = field(default_factory=dict[str, Any])
    model: dict[str, Any] | None = None
    input_schema: dict[str, Any] = field(default_factory=dict[str, Any])
    output_schema: dict[str, Any] = field(default_factory=dict[str, Any])


@dataclass(frozen=True, slots=True)
class ExecutionRequest:
    resolved: ResolvedExecution
    input: dict[str, Any]
    project_id: UUID
    actor_id: UUID | None
    idempotency_key: str | None = None


@dataclass(frozen=True, slots=True)
class ExecutionResult:
    output: dict[str, Any]
    usage: dict[str, Any] = field(default_factory=dict[str, Any])
    trace_id: str | None = None
    error_code: str | None = None
    error_message: str | None = None

    @property
    def succeeded(self) -> bool:
        return self.error_code is None


@dataclass(frozen=True, slots=True)
class ProviderCapabilities:
    """Provider 能力声明：不支持的操作用户可见，不伪造输出。"""

    execute: bool
    stream: bool
    cancel: bool
    resume: bool
    execution_types: tuple[str, ...]

    def supports(self, execution_type: str) -> bool:
        return execution_type in self.execution_types


@runtime_checkable
class RuntimeProvider(Protocol):
    name: str

    def capabilities(self) -> ProviderCapabilities: ...

    def execute(self, request: ExecutionRequest) -> Awaitable[ExecutionResult]: ...

    def stream(self, request: ExecutionRequest) -> AsyncIterator[dict[str, Any]]: ...
