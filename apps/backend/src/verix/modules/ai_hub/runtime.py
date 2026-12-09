"""AI Runtime：解析发布快照、选择 Provider、执行 AI Run。

Worker 直接在传入的 Session 上读取已发布快照，不新建引擎或会话工厂，
避免在异步 Worker 中触发跨 greenlet 的数据库访问。
"""

from __future__ import annotations

from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .contracts import ExecutionRequest, InvalidConfiguration, ResolvedExecution, Run
from .models import (
    AiAssetVersion,
    AiCapabilityVersion,
    AiResource,
    AiRun,
    AiRunEvent,
    RunStatus,
)
from .providers import PROVIDERS

TERMINAL_STATUSES = (
    RunStatus.SUCCEEDED,
    RunStatus.FAILED,
    RunStatus.CANCELLED,
    RunStatus.TIMED_OUT,
)


def get_provider(name: str):
    provider = PROVIDERS.get(name)
    if provider is None:
        raise InvalidConfiguration(f"未知 Provider: {name}")
    return provider


# 关键事件不受数量上限约束：资产创建/修改、校验、调试关联、发布计划与终态
CRITICAL_EVENT_TYPES = frozenset(
    {
        "run.started",
        "run.completed",
        "run.failed",
        "run.cancelled",
        "run.cancel_requested",
        "asset.created",
        "asset.updated",
        "asset.cloned",
        "validation.completed",
        "debug.linked",
        "plan.ready",
    }
)
EVENT_RETENTION_LIMIT = 500


async def append_event(
    db: AsyncSession,
    run_id: UUID,
    event_type: str,
    data: dict[str, Any],
    *,
    builder_run_id: UUID | None = None,
) -> None:
    """持久化 Run 事件（生命周期/工具/资产操作）；模型增量不在此持久化。

    关键事件超过保留上限仍会入库，避免长任务静默丢失资产操作状态。
    """
    from sqlalchemy import func

    column = AiRunEvent.builder_run_id if builder_run_id is not None else AiRunEvent.run_id
    identity = builder_run_id if builder_run_id is not None else run_id
    current = await db.scalar(select(func.max(AiRunEvent.seq)).where(column == identity))
    seq = (current or 0) + 1
    if seq > EVENT_RETENTION_LIMIT and event_type not in CRITICAL_EVENT_TYPES:
        return
    db.add(
        AiRunEvent(
            run_id=run_id if builder_run_id is None else None,
            builder_run_id=builder_run_id,
            seq=seq,
            type=event_type,
            data=data,
        )
    )
    await db.flush()


async def resolve_execution(db: AsyncSession, run: AiRun) -> ResolvedExecution:
    """解析 AI Run 绑定的已发布 Capability 快照（资产版本 + 依赖 + 模型资源）。"""
    capability_version = await db.scalar(
        select(AiCapabilityVersion).where(
            AiCapabilityVersion.capability_id == run.capability_id,
            AiCapabilityVersion.version == run.capability_version,
        )
    )
    if capability_version is None:
        raise InvalidConfiguration(
            f"Capability 版本不存在: {run.capability_id}@{run.capability_version}"
        )
    if capability_version.stage != "published":
        raise InvalidConfiguration("仅已发布的 Capability 版本可执行")

    asset_snapshot: dict[str, object] = {}
    if capability_version.asset_id is not None and capability_version.asset_version is not None:
        asset_version = await db.scalar(
            select(AiAssetVersion).where(
                AiAssetVersion.asset_id == capability_version.asset_id,
                AiAssetVersion.version == capability_version.asset_version,
            )
        )
        if asset_version is None:
            raise InvalidConfiguration("Capability 锁定的资产版本不存在")
        asset_snapshot = asset_version.config_snapshot or {}

    model_config: dict[str, object] | None = None
    if capability_version.model_resource_id is not None:
        resource = await db.get(AiResource, capability_version.model_resource_id)
        if resource is None or not resource.enabled:
            raise InvalidConfiguration("Capability 锁定的模型资源不可用")
        model_config = resource.config or {}

    return ResolvedExecution(
        execution_type=capability_version.execution_type,
        capability_id=run.capability_id,
        capability_version=run.capability_version,
        asset=asset_snapshot or None,
        asset_version=capability_version.asset_version,
        dependencies=capability_version.dependencies or {},
        model=model_config,
        input_schema=capability_version.input_schema or {},
        output_schema=capability_version.output_schema or {},
    )


async def execute_ai_run(db: AsyncSession, ai_run: AiRun) -> Run:
    """在调用方事务内执行 AI Run：解析快照 → Provider 执行 → 更新状态。"""
    resolved = await resolve_execution(db, ai_run)
    request = ExecutionRequest(
        resolved=resolved,
        input=dict(ai_run.input or {}),
        project_id=ai_run.project_id,
        actor_id=ai_run.actor_id,
        idempotency_key=str(ai_run.idempotency_key) if ai_run.idempotency_key else None,
    )
    # 取消边界 1：执行前已请求取消，不再启动模型/Tool
    if ai_run.status == RunStatus.CANCEL_REQUESTED:
        return await _finalize_cancelled(db, ai_run)

    ai_run.status = RunStatus.RUNNING
    await append_event(db, ai_run.id, "run.started", {"provider": ai_run.provider})
    await db.flush()

    provider = get_provider(ai_run.provider)
    result = await provider.execute(request)

    # 取消边界 2：执行结束后若已请求取消，以取消为准（外部调用可能已发生）
    if ai_run.status == RunStatus.CANCEL_REQUESTED:
        ai_run.output = result.output or None
        ai_run.usage = result.usage
        return await _finalize_cancelled(db, ai_run)

    if result.succeeded:
        ai_run.status = RunStatus.SUCCEEDED
        ai_run.output = result.output
        await append_event(db, ai_run.id, "run.completed", {"status": "succeeded"})
    else:
        ai_run.status = RunStatus.FAILED
        ai_run.error_code = result.error_code
        ai_run.error_message = result.error_message
        await append_event(
            db,
            ai_run.id,
            "run.failed",
            {"error_code": result.error_code},
        )
    ai_run.usage = result.usage
    ai_run.trace_id = result.trace_id
    await db.flush()
    # updated_at 由数据库 ON UPDATE 生成；异步 Session 中必须显式刷新后再构造 DTO
    await db.refresh(ai_run)
    return _to_run(ai_run)


async def _finalize_cancelled(db: AsyncSession, ai_run: AiRun) -> Run:
    ai_run.status = RunStatus.CANCELLED
    ai_run.error_code = "cancelled"
    ai_run.error_message = "任务在边界处被取消"
    await append_event(db, ai_run.id, "run.cancelled", {"status": "cancelled"})
    await db.flush()
    await db.refresh(ai_run)
    return _to_run(ai_run)


def _to_run(row: AiRun) -> Run:
    return Run(
        id=row.id,
        business_number=row.business_number,
        project_id=row.project_id,
        actor_id=row.actor_id,
        capability_id=row.capability_id,
        capability_version=row.capability_version,
        provider=row.provider,
        status=row.status,
        input=row.input or {},
        output=row.output,
        error_code=row.error_code,
        error_message=row.error_message,
        usage=row.usage,
        trace_id=row.trace_id,
        task_run_id=row.task_run_id,
        idempotency_key=row.idempotency_key,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )
