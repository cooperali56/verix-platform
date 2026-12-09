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
        Index("ix_ai_run_events_builder", "builder_run_id", "seq"),
    )

    id: Mapped[EntityID]
    run_id: Mapped[UUID | None] = mapped_column(ForeignKey("ai_runs.id", ondelete="CASCADE"))
    builder_run_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("ai_builder_runs.id", ondelete="CASCADE")
    )
    seq: Mapped[int]
    type: Mapped[str] = mapped_column(String(40))
    data: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class BuilderWorkspaceStatus(StrEnum):
    ACTIVE = "active"
    ARCHIVED = "archived"


class BuilderRunStatus(StrEnum):
    QUEUED = "queued"
    RUNNING = "running"
    CANCEL_REQUESTED = "cancel_requested"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    CANCELLED = "cancelled"
    TIMED_OUT = "timed_out"


class BuilderMessageRole(StrEnum):
    USER = "user"
    ASSISTANT = "assistant"


class BuilderPlanStatus(StrEnum):
    READY = "ready"
    STALE = "stale"
    CONSUMED = "consumed"


class AiBuilderWorkspace(Base):
    """AI Builder 工作空间：会话、工作资产集合与发布计划的锚点（非 AI 资产）。"""

    __tablename__ = "ai_builder_workspaces"
    __table_args__ = (
        UniqueConstraint("owner_id", "name", name="uq_ai_builder_workspaces_owner_name"),
        Index("ix_ai_builder_workspaces_owner", "owner_id", "updated_at", "id"),
    )

    id: Mapped[EntityID]
    business_number: Mapped[BusinessNumber]
    project_id: Mapped[UUID]
    owner_id: Mapped[UUID]
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(String(20), default=BuilderWorkspaceStatus.ACTIVE)
    state: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AiBuilderWorkspaceAsset(Base):
    """工作空间当前工作资产集合（草稿为主，指向正式资产 ID）。"""

    __tablename__ = "ai_builder_workspace_assets"
    __table_args__ = (
        UniqueConstraint("workspace_id", "asset_id", name="uq_ai_builder_workspace_assets"),
        Index("ix_ai_builder_workspace_assets_ws", "workspace_id", "added_at"),
    )

    id: Mapped[EntityID]
    workspace_id: Mapped[UUID] = mapped_column(
        ForeignKey("ai_builder_workspaces.id", ondelete="CASCADE")
    )
    asset_id: Mapped[UUID]
    role: Mapped[str] = mapped_column(String(20), default="working")
    added_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AiBuilderMessage(Base):
    __tablename__ = "ai_builder_messages"
    __table_args__ = (Index("ix_ai_builder_messages_ws", "workspace_id", "created_at", "id"),)

    id: Mapped[EntityID]
    workspace_id: Mapped[UUID] = mapped_column(
        ForeignKey("ai_builder_workspaces.id", ondelete="CASCADE")
    )
    role: Mapped[str] = mapped_column(String(20))
    content: Mapped[str] = mapped_column(String(20000))
    builder_run_id: Mapped[UUID | None]
    metadata_: Mapped[dict[str, Any]] = mapped_column("metadata", JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AiBuilderRun(Base):
    """Builder Run：系统 Agent 的一次构建会话执行（独立于 Asset Debug Run）。"""

    __tablename__ = "ai_builder_runs"
    __table_args__ = (
        Index("ix_ai_builder_runs_ws", "workspace_id", "created_at", "id"),
        Index("ix_ai_builder_runs_status", "status", "created_at"),
    )

    id: Mapped[EntityID]
    business_number: Mapped[BusinessNumber]
    workspace_id: Mapped[UUID] = mapped_column(
        ForeignKey("ai_builder_workspaces.id", ondelete="CASCADE")
    )
    project_id: Mapped[UUID]
    actor_id: Mapped[UUID]
    status: Mapped[str] = mapped_column(String(20), default=BuilderRunStatus.QUEUED)
    request: Mapped[str] = mapped_column(String(20000))
    summary: Mapped[str | None] = mapped_column(String(8000))
    output: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    error_code: Mapped[str | None] = mapped_column(String(40))
    error_message: Mapped[str | None] = mapped_column(String(2000))
    usage: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    trace_id: Mapped[str | None] = mapped_column(String(64))
    task_run_id: Mapped[UUID | None]
    debug_run_ids: Mapped[list[Any]] = mapped_column(JSONB, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class AiBuilderPlan(Base):
    """发布计划：绑定草稿修订与依赖版本的不可变快照。"""

    __tablename__ = "ai_builder_plans"
    __table_args__ = (
        Index("ix_ai_builder_plans_ws", "workspace_id", "created_at", "id"),
        Index("ix_ai_builder_plans_capability", "capability_id"),
    )

    id: Mapped[EntityID]
    business_number: Mapped[BusinessNumber]
    workspace_id: Mapped[UUID] = mapped_column(
        ForeignKey("ai_builder_workspaces.id", ondelete="CASCADE")
    )
    project_id: Mapped[UUID]
    capability_id: Mapped[UUID]
    builder_run_id: Mapped[UUID | None]
    status: Mapped[str] = mapped_column(String(20), default=BuilderPlanStatus.READY)
    plan: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    fingerprint: Mapped[str] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    consumed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class SceneBindingStatus(StrEnum):
    ACTIVE = "active"
    DISABLED = "disabled"


class CandidateStatus(StrEnum):
    PENDING = "pending"
    PARTIALLY_APPLIED = "partially_applied"
    APPLIED = "applied"
    REJECTED = "rejected"
    SUPERSEDED = "superseded"


class AiSceneBinding(Base):
    """项目级 Scene→Capability 正式版本绑定（一个项目每个 Scene 一条生效绑定）。"""

    __tablename__ = "ai_scene_bindings"
    __table_args__ = (
        UniqueConstraint("project_id", "scene_key", name="uq_ai_scene_bindings_project_scene"),
        Index("ix_ai_scene_bindings_scene", "scene_key", "project_id"),
    )

    id: Mapped[EntityID]
    project_id: Mapped[UUID]
    scene_key: Mapped[str] = mapped_column(String(80))
    scene_version: Mapped[str] = mapped_column(String(20))
    capability_id: Mapped[UUID]
    capability_version: Mapped[int]
    status: Mapped[str] = mapped_column(String(20), default=SceneBindingStatus.ACTIVE)
    binding_revision: Mapped[int] = mapped_column(default=1)
    created_by: Mapped[UUID]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class AiBusinessCandidate(Base):
    """AI 产出转换后的业务候选结果（采用前不进入业务库）。"""

    __tablename__ = "ai_business_candidates"
    __table_args__ = (
        UniqueConstraint("actor_id", "idempotency_key", name="uq_ai_business_candidates_idem"),
        Index("ix_ai_business_candidates_project", "project_id", "status", "created_at", "id"),
        Index("ix_ai_business_candidates_run", "run_id"),
    )

    id: Mapped[EntityID]
    business_number: Mapped[BusinessNumber]
    project_id: Mapped[UUID]
    actor_id: Mapped[UUID]
    scene_key: Mapped[str] = mapped_column(String(80))
    scene_version: Mapped[str] = mapped_column(String(20))
    binding_revision: Mapped[int | None]
    run_id: Mapped[UUID]
    capability_id: Mapped[UUID]
    capability_version: Mapped[int]
    business_ref: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    payload: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    items: Mapped[list[Any]] = mapped_column(JSONB, default=list)
    status: Mapped[str] = mapped_column(String(20), default=CandidateStatus.PENDING)
    adopted_refs: Mapped[list[Any]] = mapped_column(JSONB, default=list)
    idempotency_key: Mapped[UUID | None]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AiBusinessLink(Base):
    """候选结果采用后生成的真实业务对象引用（支持按业务对象反查 AI Run）。"""

    __tablename__ = "ai_business_links"
    __table_args__ = (
        Index("ix_ai_business_links_object", "object_type", "object_id"),
        UniqueConstraint(
            "candidate_id", "object_type", "object_id", name="uq_ai_business_links_target"
        ),
    )

    id: Mapped[EntityID]
    candidate_id: Mapped[UUID] = mapped_column(
        ForeignKey("ai_business_candidates.id", ondelete="CASCADE")
    )
    project_id: Mapped[UUID]
    object_type: Mapped[str] = mapped_column(String(64))
    object_id: Mapped[str] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AiBusinessFeedback(Base):
    """业务侧对 AI 结果的反馈（Batch 05 评测数据集来源）。"""

    __tablename__ = "ai_business_feedback"
    __table_args__ = (
        Index("ix_ai_business_feedback_run", "run_id"),
        Index("ix_ai_business_feedback_scene", "scene_key", "created_at"),
    )

    id: Mapped[EntityID]
    business_number: Mapped[BusinessNumber]
    project_id: Mapped[UUID]
    actor_id: Mapped[UUID]
    scene_key: Mapped[str] = mapped_column(String(80))
    run_id: Mapped[UUID]
    candidate_id: Mapped[UUID | None]
    capability_id: Mapped[UUID]
    capability_version: Mapped[int]
    verdict: Mapped[str] = mapped_column(String(20))
    adoption: Mapped[str] = mapped_column(String(20))
    reason: Mapped[str | None] = mapped_column(String(1000))
    edited_summary: Mapped[str | None] = mapped_column(String(2000))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class EvalVersionStage(StrEnum):
    DRAFT = "draft"
    PUBLISHED = "published"


class ExperimentStatus(StrEnum):
    QUEUED = "queued"
    RUNNING = "running"
    CANCEL_REQUESTED = "cancel_requested"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    CANCELLED = "cancelled"
    TIMED_OUT = "timed_out"


class EvalResultStatus(StrEnum):
    PASSED = "passed"
    QUALITY_FAILED = "quality_failed"
    SCHEMA_FAILED = "schema_failed"
    AI_FAILED = "ai_failed"
    EVALUATOR_FAILED = "evaluator_failed"
    CANCELLED = "cancelled"
    NOT_RUN = "not_run"
    PENDING_HUMAN = "pending_human"


class AiEvalDataset(Base):
    __tablename__ = "ai_eval_datasets"
    __table_args__ = (
        UniqueConstraint("project_id", "name", name="uq_ai_eval_datasets_project_name"),
        Index("ix_ai_eval_datasets_project", "project_id", "updated_at", "id"),
    )

    id: Mapped[EntityID]
    business_number: Mapped[BusinessNumber]
    project_id: Mapped[UUID]
    owner_id: Mapped[UUID]
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(String(1000))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class AiEvalDatasetVersion(Base):
    __tablename__ = "ai_eval_dataset_versions"
    __table_args__ = (
        UniqueConstraint("dataset_id", "version", name="uq_ai_eval_dataset_versions"),
    )

    id: Mapped[EntityID]
    dataset_id: Mapped[UUID] = mapped_column(ForeignKey("ai_eval_datasets.id", ondelete="CASCADE"))
    version: Mapped[int]
    stage: Mapped[str] = mapped_column(String(20), default=EvalVersionStage.DRAFT)
    notes: Mapped[str | None] = mapped_column(String(1000))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AiEvalSample(Base):
    __tablename__ = "ai_eval_samples"
    __table_args__ = (
        UniqueConstraint(
            "dataset_version_id", "ordinal", name="uq_ai_eval_samples_version_ordinal"
        ),
    )

    id: Mapped[EntityID]
    dataset_version_id: Mapped[UUID] = mapped_column(
        ForeignKey("ai_eval_dataset_versions.id", ondelete="CASCADE")
    )
    ordinal: Mapped[int]
    name: Mapped[str] = mapped_column(String(120))
    input: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    reference_output: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    expected: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    category: Mapped[str] = mapped_column(String(40), default="general")
    tags: Mapped[list[Any]] = mapped_column(JSONB, default=list)
    source: Mapped[str] = mapped_column(String(40), default="manual")
    source_run_id: Mapped[UUID | None]
    review_status: Mapped[str] = mapped_column(String(20), default="approved")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AiEvaluator(Base):
    __tablename__ = "ai_evaluators"
    __table_args__ = (UniqueConstraint("project_id", "name", name="uq_ai_evaluators_project_name"),)

    id: Mapped[EntityID]
    business_number: Mapped[BusinessNumber]
    project_id: Mapped[UUID]
    owner_id: Mapped[UUID]
    name: Mapped[str] = mapped_column(String(120))
    type: Mapped[str] = mapped_column(String(32))
    config: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    version: Mapped[int] = mapped_column(default=1)
    enabled: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class AiEvalExperiment(Base):
    __tablename__ = "ai_eval_experiments"
    __table_args__ = (
        Index("ix_ai_eval_experiments_project", "project_id", "created_at", "id"),
        Index("ix_ai_eval_experiments_status", "status", "created_at"),
    )

    id: Mapped[EntityID]
    business_number: Mapped[BusinessNumber]
    project_id: Mapped[UUID]
    actor_id: Mapped[UUID]
    name: Mapped[str] = mapped_column(String(160))
    capability_id: Mapped[UUID]
    capability_version: Mapped[int]
    dataset_version_id: Mapped[UUID]
    evaluators: Mapped[list[Any]] = mapped_column(JSONB, default=list)
    repetitions: Mapped[int] = mapped_column(default=1)
    concurrency: Mapped[int] = mapped_column(default=1)
    status: Mapped[str] = mapped_column(String(20), default=ExperimentStatus.QUEUED)
    progress: Mapped[int] = mapped_column(default=0)
    summary: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    baseline_experiment_id: Mapped[UUID | None]
    error_code: Mapped[str | None] = mapped_column(String(40))
    error_message: Mapped[str | None] = mapped_column(String(2000))
    task_run_id: Mapped[UUID | None]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AiEvalResult(Base):
    __tablename__ = "ai_eval_results"
    __table_args__ = (
        Index("ix_ai_eval_results_experiment", "experiment_id", "sample_id"),
        Index("ix_ai_eval_results_run", "run_id"),
    )

    id: Mapped[EntityID]
    experiment_id: Mapped[UUID] = mapped_column(
        ForeignKey("ai_eval_experiments.id", ondelete="CASCADE")
    )
    sample_id: Mapped[UUID]
    repetition: Mapped[int] = mapped_column(default=1)
    run_id: Mapped[UUID | None]
    status: Mapped[str] = mapped_column(String(24))
    scores: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    reasons: Mapped[list[Any]] = mapped_column(JSONB, default=list)
    output: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    duration_ms: Mapped[int | None]
    usage: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    evaluator_snapshot: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    human_verdict: Mapped[str | None] = mapped_column(String(20))
    human_score: Mapped[int | None]
    human_reason: Mapped[str | None] = mapped_column(String(1000))
    reviewed_by: Mapped[UUID | None]
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AiQualityPolicy(Base):
    __tablename__ = "ai_quality_policies"
    __table_args__ = (
        UniqueConstraint("project_id", "capability_id", name="uq_ai_quality_policies_capability"),
    )

    id: Mapped[EntityID]
    business_number: Mapped[BusinessNumber]
    project_id: Mapped[UUID]
    capability_id: Mapped[UUID]
    enabled: Mapped[bool] = mapped_column(default=True)
    min_pass_rate: Mapped[int] = mapped_column(default=100)
    required_evaluators: Mapped[list[Any]] = mapped_column(JSONB, default=list)
    max_regression: Mapped[int] = mapped_column(default=0)
    require_human: Mapped[bool] = mapped_column(default=False)
    version: Mapped[int] = mapped_column(default=1)
    created_by: Mapped[UUID]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class AiQualityCheck(Base):
    """发布前质量证据：绑定草稿指纹，草稿/依赖变化后自动失效。"""

    __tablename__ = "ai_quality_checks"
    __table_args__ = (
        Index("ix_ai_quality_checks_capability", "capability_id", "created_at"),
        UniqueConstraint("fingerprint", name="uq_ai_quality_checks_fingerprint"),
    )

    id: Mapped[EntityID]
    project_id: Mapped[UUID]
    capability_id: Mapped[UUID]
    policy_version: Mapped[int]
    experiment_id: Mapped[UUID]
    fingerprint: Mapped[str] = mapped_column(String(64))
    passed: Mapped[bool]
    details: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    consumed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
