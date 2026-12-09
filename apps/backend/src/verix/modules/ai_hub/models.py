"""AI Hub 领域模型：资产、版本、Capability、资源、Run。"""

from datetime import datetime
from enum import StrEnum
from typing import Any
from uuid import UUID

from sqlalchemy import DateTime, ForeignKey, Index, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from verix.shared.database import Base, BusinessNumber, EntityID


def now() -> datetime:
    return datetime.now()


class AssetType(StrEnum):
    AGENT = "agent"
    SKILL = "skill"
    TOOL = "tool"
    WORKFLOW = "workflow"
    PROMPT = "prompt"
    KNOWLEDGE_BASE = "knowledge_base"


class AssetStatus(StrEnum):
    DRAFT = "draft"
    READY = "ready"
    PUBLISHED = "published"
    DEPRECATED = "deprecated"
    ARCHIVED = "archived"


class VersionStage(StrEnum):
    DRAFT = "draft"
    PUBLISHED = "published"


class ExecutionType(StrEnum):
    DIRECT_LLM = "direct_llm"
    AGENT = "agent"
    TOOL = "tool"
    WORKFLOW = "workflow"


class ResourceType(StrEnum):
    MODEL_PROVIDER = "model_provider"
    HTTP_CONNECTION = "http_connection"
    MCP_CONNECTION = "mcp_connection"
    SECRET_REFERENCE = "secret_reference"
    EXECUTION_PROFILE = "execution_profile"


class RunStatus(StrEnum):
    QUEUED = "queued"
    RUNNING = "running"
    CANCEL_REQUESTED = "cancel_requested"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    CANCELLED = "cancelled"
    TIMED_OUT = "timed_out"


class AiAsset(Base):
    __tablename__ = "ai_assets"
    __table_args__ = (
        UniqueConstraint("project_id", "type", "name", name="uq_ai_assets_project_type_name"),
        Index("ix_ai_assets_project_type", "project_id", "type", "updated_at", "id"),
        Index("ix_ai_assets_updated", "updated_at", "id"),
    )

    id: Mapped[EntityID]
    business_number: Mapped[BusinessNumber]
    project_id: Mapped[UUID]
    owner_id: Mapped[UUID]
    type: Mapped[str] = mapped_column(String(32))
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(String(1000))
    tags: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    status: Mapped[str] = mapped_column(String(20), default=AssetStatus.DRAFT)
    enabled: Mapped[bool] = mapped_column(default=True)
    config: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class AiAssetVersion(Base):
    __tablename__ = "ai_asset_versions"
    __table_args__ = (
        UniqueConstraint("asset_id", "version", name="uq_ai_asset_versions_asset_version"),
        Index("ix_ai_asset_versions_asset_stage", "asset_id", "stage", "version"),
    )

    id: Mapped[EntityID]
    asset_id: Mapped[UUID] = mapped_column(ForeignKey("ai_assets.id", ondelete="CASCADE"))
    version: Mapped[int]
    stage: Mapped[str] = mapped_column(String(20), default=VersionStage.DRAFT)
    config_snapshot: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    notes: Mapped[str | None] = mapped_column(String(1000))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AiCapability(Base):
    __tablename__ = "ai_capabilities"
    __table_args__ = (
        UniqueConstraint("project_id", "name", name="uq_ai_capabilities_project_name"),
        Index("ix_ai_capabilities_project", "project_id", "updated_at", "id"),
    )

    id: Mapped[EntityID]
    business_number: Mapped[BusinessNumber]
    project_id: Mapped[UUID]
    owner_id: Mapped[UUID]
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(String(1000))
    execution_type: Mapped[str] = mapped_column(String(32))
    input_schema: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    output_schema: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    asset_id: Mapped[UUID | None] = mapped_column(ForeignKey("ai_assets.id", ondelete="SET NULL"))
    status: Mapped[str] = mapped_column(String(20), default=AssetStatus.DRAFT)
    enabled: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class AiCapabilityVersion(Base):
    __tablename__ = "ai_capability_versions"
    __table_args__ = (
        UniqueConstraint("capability_id", "version", name="uq_ai_capability_versions_cap_version"),
        Index("ix_ai_capability_versions_cap_stage", "capability_id", "stage", "version"),
    )

    id: Mapped[EntityID]
    capability_id: Mapped[UUID] = mapped_column(
        ForeignKey("ai_capabilities.id", ondelete="CASCADE")
    )
    version: Mapped[int]
    stage: Mapped[str] = mapped_column(String(20), default=VersionStage.DRAFT)
    execution_type: Mapped[str] = mapped_column(String(32))
    asset_id: Mapped[UUID | None]
    asset_version: Mapped[int | None]
    model_resource_id: Mapped[UUID | None]
    dependencies: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    input_schema: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    output_schema: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AiResource(Base):
    __tablename__ = "ai_resources"
    __table_args__ = (
        UniqueConstraint("project_id", "type", "name", name="uq_ai_resources_project_type_name"),
        Index("ix_ai_resources_project_type", "project_id", "type", "id"),
    )

    id: Mapped[EntityID]
    business_number: Mapped[BusinessNumber]
    project_id: Mapped[UUID]
    owner_id: Mapped[UUID]
    type: Mapped[str] = mapped_column(String(32))
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(String(1000))
    config: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    enabled: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class AiRun(Base):
    __tablename__ = "ai_runs"
    __table_args__ = (
        UniqueConstraint("actor_id", "idempotency_key", name="uq_ai_runs_actor_idempotency"),
        Index("ix_ai_runs_project_status", "project_id", "status", "created_at", "id"),
        Index("ix_ai_runs_capability", "capability_id", "created_at", "id"),
    )

    id: Mapped[EntityID]
    business_number: Mapped[BusinessNumber]
    project_id: Mapped[UUID]
    actor_id: Mapped[UUID | None]
    capability_id: Mapped[UUID]
    capability_version: Mapped[int]
    provider: Mapped[str] = mapped_column(String(32))
    status: Mapped[str] = mapped_column(String(20), default=RunStatus.QUEUED)
    input: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    output: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    error_code: Mapped[str | None] = mapped_column(String(40))
    error_message: Mapped[str | None] = mapped_column(String(2000))
    usage: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    trace_id: Mapped[str | None] = mapped_column(String(64))
    task_run_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("task_runs.id", ondelete="SET NULL")
    )
    idempotency_key: Mapped[UUID | None]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class AiRunEvent(Base):
    """AI Run 事件（持久化）：SSE 回放与审计的事实来源。

    只持久化生命周期与工具级事件；模型增量 Token 属瞬时事件，不承诺回放。
    """

    __tablename__ = "ai_run_events"
    __table_args__ = (
        UniqueConstraint("run_id", "seq", name="uq_ai_run_events_run_seq"),
        Index("ix_ai_run_events_run", "run_id", "seq"),
    )

    id: Mapped[EntityID]
    run_id: Mapped[UUID] = mapped_column(ForeignKey("ai_runs.id", ondelete="CASCADE"))
    seq: Mapped[int]
    type: Mapped[str] = mapped_column(String(40))
    data: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
