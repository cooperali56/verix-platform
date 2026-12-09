"""业务集成层：Scene 绑定、执行、候选结果采用、反馈与溯源。

职责边界：
- 本模块只做业务与 AI Runtime 之间的映射与治理，不拥有业务数据。
- 业务保存由业务领域服务负责；业务模块未就绪时采用阶段返回明确 BLOCKED。
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any, Protocol, cast
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from .application import CapabilityService
from .contracts import (
    CapabilityMissing,
    ExecutionRequest,
    InvalidConfiguration,
    NotPublished,
    ResolvedExecution,
)
from .models import (
    AiBusinessCandidate,
    AiBusinessFeedback,
    AiBusinessLink,
    AiCapability,
    AiRun,
    AiSceneBinding,
    CandidateStatus,
    RunStatus,
    SceneBindingStatus,
)
from .providers import PROVIDERS
from .runtime import append_event, resolve_execution
from .scenes import AdoptionMode, RiskLevel, SceneDefinition, binding_compatible
from .scenes import get as get_scene

# ---------------------------------------------------------------------------
# 业务上下文与业务工具（由业务模块实现；未就绪时为测试夹具）
# ---------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class ContextData:
    """业务上下文：值与来源版本。"""

    values: dict[str, Any]
    sources: dict[str, str] = field(default_factory=dict[str, str])


class DomainContextProvider(Protocol):
    scene_key: str

    async def load(
        self, *, project_id: UUID, actor_id: UUID, request: dict[str, Any]
    ) -> ContextData: ...


class BusinessTool(Protocol):
    name: str
    scene_key: str
    risk: RiskLevel

    async def invoke(
        self, *, project_id: UUID, actor_id: UUID, payload: dict[str, Any]
    ) -> dict[str, Any]: ...


_CONTEXT_PROVIDERS: dict[str, DomainContextProvider] = {}
_BUSINESS_TOOLS: dict[str, BusinessTool] = {}


def register_context_provider(provider: DomainContextProvider) -> None:
    _CONTEXT_PROVIDERS[provider.scene_key] = provider


def register_business_tool(tool: BusinessTool) -> None:
    if tool.risk in (RiskLevel.R2, RiskLevel.R3):
        # 审批机制未就绪：R2/R3 默认拒绝注册，避免静默放开
        raise InvalidConfiguration(f"业务工具风险等级 {tool.risk} 尚未开放（缺少审批机制）")
    _BUSINESS_TOOLS[tool.name] = tool


def context_provider_for(scene_key: str) -> DomainContextProvider | None:
    return _CONTEXT_PROVIDERS.get(scene_key)


def business_tool(name: str) -> BusinessTool:
    tool = _BUSINESS_TOOLS.get(name)
    if tool is None:
        raise InvalidConfiguration(f"未注册的业务工具: {name}")
    return tool


def business_tool_names() -> set[str]:
    return set(_BUSINESS_TOOLS)


# ---------------------------------------------------------------------------
# 结果映射（声明式，无代码生成）
# ---------------------------------------------------------------------------


def extract_items(payload: dict[str, Any], scene: SceneDefinition) -> list[dict[str, Any]]:
    """按声明式规则从 Capability 输出抽取业务候选条目。"""
    path = scene.output_mapping.items_path
    source: Any = payload
    if path:
        for segment in path.split("."):
            if not isinstance(source, dict):
                return []
            source = cast(dict[str, Any], source).get(segment)
    mapped: list[dict[str, Any]] = []
    entries: list[Any]
    if isinstance(source, list):
        entries = cast(list[Any], source)
    elif isinstance(source, dict):
        entries = [cast(dict[str, Any], source)]
    else:
        return []
    for raw in entries:
        if not isinstance(raw, dict):
            continue
        row: dict[str, Any] = cast(dict[str, Any], raw)
        item: dict[str, Any] = {
            target: row.get(source_key)
            for target, source_key in scene.output_mapping.field_map.items()
        }
        if any(
            item.get(name) in (None, "", [], {}) for name in scene.output_mapping.required_fields
        ):
            continue
        mapped.append(item)
    return mapped


def validate_output(payload: dict[str, Any], scene: SceneDefinition) -> tuple[bool, str]:
    """AI 输出必须先满足 Capability 输出契约（由 Runtime 已强制）再满足 Scene 契约。"""
    from .scenes import validate_payload

    return validate_payload(payload, scene.output_schema)


def fingerprint(payload: dict[str, Any]) -> str:
    return hashlib.sha256(
        json.dumps(payload, sort_keys=True, ensure_ascii=False, default=str).encode()
    ).hexdigest()


# ---------------------------------------------------------------------------
# 绑定
# ---------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class Binding:
    id: UUID
    project_id: UUID
    scene_key: str
    scene_version: str
    capability_id: UUID
    capability_version: int
    status: str
    revision: int
    created_at: datetime
    updated_at: datetime


class BindingService:
    def __init__(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        self._sessions = sessions

    async def list_compatible(
        self, db: AsyncSession, project_id: UUID, scene_key: str
    ) -> list[dict[str, Any]]:
        scene = get_scene(scene_key)
        rows = await db.scalars(
            select(AiCapability).where(
                AiCapability.project_id == project_id,
                AiCapability.status == "published",
                AiCapability.enabled.is_(True),
            )
        )

        result: list[dict[str, Any]] = []
        for row in rows:
            ok, reason = binding_compatible(
                scene,
                {
                    "execution_type": row.execution_type,
                    "input_schema": row.input_schema or {},
                    "output_schema": row.output_schema or {},
                },
            )
            if not ok:
                continue
            try:
                published = await CapabilityService(self._sessions).published_version(db, row.id)
            except NotPublished:
                continue
            result.append(
                {
                    "capability_id": str(row.id),
                    "name": row.name,
                    "execution_type": row.execution_type,
                    "capability_version": published.version,
                    "reason": reason,
                }
            )
        return result

    async def current(self, db: AsyncSession, project_id: UUID, scene_key: str) -> Binding | None:
        row = await db.scalar(
            select(AiSceneBinding).where(
                AiSceneBinding.project_id == project_id,
                AiSceneBinding.scene_key == scene_key,
            )
        )
        if row is None or row.status != SceneBindingStatus.ACTIVE:
            return None
        return _binding_dto(row)

    async def bind(
        self,
        db: AsyncSession,
        project_id: UUID,
        scene_key: str,
        capability_id: UUID,
        actor_id: UUID,
        capability_version: int | None = None,
    ) -> Binding:
        scene = get_scene(scene_key)
        capabilities = CapabilityService(self._sessions)
        try:
            capability = await capabilities.get(db, project_id, capability_id)
            published = await capabilities.published_version(db, capability_id)
        except (CapabilityMissing, NotPublished):
            raise InvalidConfiguration("Capability 不存在或未发布") from None

        ok, reason = binding_compatible(
            scene,
            {
                "execution_type": capability.execution_type,
                "input_schema": capability.input_schema,
                "output_schema": capability.output_schema,
            },
        )
        if not ok:
            raise InvalidConfiguration(f"Capability 契约与 Scene 不兼容: {reason}")
        if capability_version is not None and capability_version != published.version:
            raise InvalidConfiguration("仅支持绑定已发布的正式版本")

        row = await db.scalar(
            select(AiSceneBinding)
            .where(
                AiSceneBinding.project_id == project_id,
                AiSceneBinding.scene_key == scene_key,
            )
            .with_for_update()
        )
        if row is None:
            row = AiSceneBinding(
                project_id=project_id,
                scene_key=scene_key,
                scene_version=scene.contract_version,
                capability_id=capability_id,
                capability_version=published.version,
                status=SceneBindingStatus.ACTIVE,
                binding_revision=1,
                created_by=actor_id,
            )
            db.add(row)
        else:
            row.capability_id = capability_id
            row.capability_version = published.version
            row.scene_version = scene.contract_version
            row.status = SceneBindingStatus.ACTIVE
            row.binding_revision += 1
        await db.flush()
        await db.refresh(row)
        return _binding_dto(row)

    async def check_effective(
        self, db: AsyncSession, project_id: UUID, scene_key: str
    ) -> tuple[Binding, dict[str, Any]]:
        """执行时重新校验：绑定存在、Capability 仍启用、版本仍有效。"""
        binding = await self.current(db, project_id, scene_key)
        if binding is None:
            raise InvalidConfiguration("Scene 未绑定 Capability")
        capabilities = CapabilityService(self._sessions)
        capability = await capabilities.get(db, project_id, binding.capability_id)
        if not capability.enabled:
            raise InvalidConfiguration("绑定的 Capability 已停用")
        try:
            published = await capabilities.published_version(db, binding.capability_id)
        except NotPublished:
            raise InvalidConfiguration("绑定版本已失效") from None
        return binding, {
            "capability_id": capability.id,
            "execution_type": capability.execution_type,
            "input_schema": capability.input_schema,
            "output_schema": capability.output_schema,
            "published_version": published.version,
        }


def _binding_dto(row: AiSceneBinding) -> Binding:
    return Binding(
        id=row.id,
        project_id=row.project_id,
        scene_key=row.scene_key,
        scene_version=row.scene_version,
        capability_id=row.capability_id,
        capability_version=row.capability_version,
        status=row.status,
        revision=row.binding_revision,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


# ---------------------------------------------------------------------------
# 执行
# ---------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class SceneExecution:
    run_id: UUID
    business_number: str
    candidate_id: UUID
    candidate_number: str
    status: str
    output: dict[str, Any]


async def execute_scene(
    sessions: async_sessionmaker[AsyncSession],
    *,
    project_id: UUID,
    actor_id: UUID,
    scene_key: str,
    payload: dict[str, Any],
    business_ref: dict[str, Any],
    idempotency_key: UUID | None,
) -> SceneExecution:
    """执行 Scene：解析绑定 → 业务上下文 → 真实 Runtime → 候选结果。

    复用 Batch 02 的 ai_runs 作为唯一 Run 事实来源（不新增状态机）。
    """
    scene = get_scene(scene_key)
    if scene.risk == RiskLevel.R3:
        raise InvalidConfiguration("该 Scene 的风险等级默认拒绝执行")

    bindings = BindingService(sessions)
    async with sessions() as db:
        binding, _capability_meta = await bindings.check_effective(db, project_id, scene_key)

        # 幂等：同一 actor + key 已存在则直接返回既有候选
        if idempotency_key is not None:
            existing = await db.scalar(
                select(AiBusinessCandidate).where(
                    AiBusinessCandidate.actor_id == actor_id,
                    AiBusinessCandidate.idempotency_key == idempotency_key,
                )
            )
            if existing is not None:
                return SceneExecution(
                    run_id=existing.run_id,
                    business_number="",
                    candidate_id=existing.id,
                    candidate_number=existing.business_number,
                    status=existing.status,
                    output=existing.payload,
                )

        # 业务上下文（授权数据）+ 请求参数
        context = await _load_context(scene, project_id, actor_id, payload)
        merged_input: dict[str, Any] = {**context.values, **payload}

        run = AiRun(
            project_id=project_id,
            actor_id=actor_id,
            capability_id=binding.capability_id,
            capability_version=binding.capability_version,
            provider="agno",
            input=merged_input,
            status=RunStatus.RUNNING,
        )
        db.add(run)
        await db.flush()
        await db.refresh(run)
        run_id = run.id
        run_number = run.business_number
        await db.commit()

    # 真实执行（复用 Provider；失败时 Run 落 failed，不伪造输出）
    async with sessions() as db:
        run_row = await db.get(AiRun, run_id)
        assert run_row is not None
        resolved = await resolve_execution(db, run_row)
        request = ExecutionRequest(
            resolved=ResolvedExecution(
                execution_type=resolved.execution_type,
                capability_id=resolved.capability_id,
                capability_version=resolved.capability_version,
                asset=resolved.asset,
                asset_version=resolved.asset_version,
                dependencies=resolved.dependencies,
                model=resolved.model,
                input_schema=resolved.input_schema,
                output_schema=resolved.output_schema,
            ),
            input=merged_input,
            project_id=project_id,
            actor_id=actor_id,
        )
        provider = PROVIDERS["agno"]
        result = await provider.execute(request)

    async with sessions.begin() as db:
        run_row = await db.get(AiRun, run_id)
        assert run_row is not None
        if result.succeeded:
            run_row.status = RunStatus.SUCCEEDED
            run_row.output = result.output
        else:
            run_row.status = RunStatus.FAILED
            run_row.error_code = result.error_code
            run_row.error_message = result.error_message
        run_row.usage = result.usage
        await db.flush()
        run_output: dict[str, Any] = result.output or {}

        # 输出契约校验（Scene 层）
        contract_ok, contract_reason = validate_output(run_output, scene)
        items = extract_items(run_output, scene) if result.succeeded and contract_ok else []
        candidate = AiBusinessCandidate(
            project_id=project_id,
            actor_id=actor_id,
            scene_key=scene_key,
            scene_version=scene.contract_version,
            binding_revision=binding.revision,
            run_id=run_id,
            capability_id=binding.capability_id,
            capability_version=binding.capability_version,
            business_ref=business_ref,
            payload=run_output,
            items=items,
            status=CandidateStatus.PENDING if items else CandidateStatus.REJECTED,
            idempotency_key=idempotency_key,
        )
        db.add(candidate)
        await db.flush()
        await db.refresh(candidate)
        await append_event(
            db,
            run_id,
            "run.completed" if result.succeeded else "run.failed",
            {
                "scene_key": scene_key,
                "candidate_id": str(candidate.id),
                "contract_ok": contract_ok,
                "contract_reason": contract_reason,
            },
        )
        return SceneExecution(
            run_id=run_id,
            business_number=run_number,
            candidate_id=candidate.id,
            candidate_number=candidate.business_number,
            status=candidate.status,
            output=run_output,
        )


async def _load_context(
    scene: SceneDefinition, project_id: UUID, actor_id: UUID, payload: dict[str, Any]
) -> ContextData:
    provider = context_provider_for(scene.key)
    if provider is None:
        # 无业务上下文提供者：仅允许不依赖业务对象的场景
        if scene.context_requirements and scene.context_requirements != ("project",):
            raise InvalidConfiguration(
                f"缺少业务上下文提供者（{scene.key}），需业务模块实现 DomainContextProvider"
            )
        return ContextData(values={}, sources={})
    return await provider.load(project_id=project_id, actor_id=actor_id, request=payload)


# ---------------------------------------------------------------------------
# 候选结果与采用
# ---------------------------------------------------------------------------


class AdoptionBlocked(Exception):
    """业务模块未就绪：无法完成真实业务保存。"""


@dataclass(frozen=True, slots=True)
class AdoptionOutcome:
    candidate_id: UUID
    status: str
    adopted_refs: list[dict[str, Any]]
    skipped_indexes: list[int]
    blocked_reason: str | None


def _business_saver(scene_key: str) -> Any:
    """业务保存适配器（由业务模块注册；未注册表示该业务模块未就绪）。"""
    from .business_adapters import saver_for

    return saver_for(scene_key)


async def adopt_candidate(
    sessions: async_sessionmaker[AsyncSession],
    *,
    project_id: UUID,
    actor_id: UUID,
    candidate_id: UUID,
    indexes: list[int] | None,
) -> AdoptionOutcome:
    """采用候选结果：先重新校验，再调用业务领域服务保存。"""
    async with sessions.begin() as db:
        candidate = await db.get(AiBusinessCandidate, candidate_id, with_for_update=True)
        if candidate is None or candidate.project_id != project_id:
            raise InvalidConfiguration("候选结果不存在")
        if candidate.status in (CandidateStatus.APPLIED, CandidateStatus.REJECTED):
            # 幂等：已决策的候选不重复保存
            return AdoptionOutcome(
                candidate_id=candidate.id,
                status=candidate.status,
                adopted_refs=list(candidate.adopted_refs or []),
                skipped_indexes=[],
                blocked_reason=None,
            )
        scene = get_scene(candidate.scene_key)
        if scene.adoption == AdoptionMode.AUTO_EXECUTE:
            raise InvalidConfiguration("AUTO_EXECUTE 需显式授权，当前不可用")

        # 采用阶段重新校验：Run 仍成功、Capability 版本仍有效
        run = await db.get(AiRun, candidate.run_id)
        if run is None or run.status != RunStatus.SUCCEEDED:
            raise InvalidConfiguration("原始 AI Run 未成功，不能采用")
        capabilities = CapabilityService(sessions)
        try:
            await capabilities.version(db, candidate.capability_id, candidate.capability_version)
        except Exception:  # noqa: BLE001
            raise InvalidConfiguration("Capability 版本已失效") from None

        items: list[dict[str, Any]] = list(candidate.items or [])
        chosen = items if indexes is None else [items[i] for i in indexes if 0 <= i < len(items)]
        skipped = [] if indexes is None else [i for i in indexes if not (0 <= i < len(items))]
        saver = _business_saver(candidate.scene_key)
        if saver is None:
            # 业务模块未就绪：不伪造业务保存
            raise AdoptionBlocked(f"业务模块未就绪：{scene.module} 的业务保存适配器未注册")

        created = await saver.save(
            sessions=sessions,
            project_id=project_id,
            actor_id=actor_id,
            items=chosen,
            business_ref=candidate.business_ref or {},
        )
        refs = [
            {"object_type": scene.business_object_type, "object_id": str(obj_id)}
            for obj_id in created
        ]
        for ref in refs:
            db.add(
                AiBusinessLink(
                    candidate_id=candidate.id,
                    project_id=project_id,
                    object_type=ref["object_type"],
                    object_id=ref["object_id"],
                )
            )
        candidate.adopted_refs = refs
        candidate.status = (
            CandidateStatus.APPLIED
            if len(chosen) == len(items)
            else CandidateStatus.PARTIALLY_APPLIED
        )
        candidate.decided_at = datetime.now(UTC)
        await db.flush()
        return AdoptionOutcome(
            candidate_id=candidate.id,
            status=candidate.status,
            adopted_refs=refs,
            skipped_indexes=skipped,
            blocked_reason=None,
        )


async def reject_candidate(
    sessions: async_sessionmaker[AsyncSession],
    *,
    project_id: UUID,
    candidate_id: UUID,
) -> None:
    async with sessions.begin() as db:
        candidate = await db.get(AiBusinessCandidate, candidate_id, with_for_update=True)
        if candidate is None or candidate.project_id != project_id:
            raise InvalidConfiguration("候选结果不存在")
        if candidate.status == CandidateStatus.APPLIED:
            raise InvalidConfiguration("已采用的候选不能拒绝")
        candidate.status = CandidateStatus.REJECTED
        candidate.decided_at = datetime.now(UTC)
        await db.flush()


async def submit_feedback(
    sessions: async_sessionmaker[AsyncSession],
    *,
    project_id: UUID,
    actor_id: UUID,
    scene_key: str,
    run_id: UUID,
    candidate_id: UUID | None,
    verdict: str,
    adoption: str,
    reason: str | None,
    edited_summary: str | None,
) -> dict[str, Any]:
    if verdict not in {"valid", "invalid"}:
        raise InvalidConfiguration("verdict 仅支持 valid/invalid")
    if adoption not in {"accepted", "partial", "rejected"}:
        raise InvalidConfiguration("adoption 仅支持 accepted/partial/rejected")
    get_scene(scene_key)
    async with sessions.begin() as db:
        run = await db.get(AiRun, run_id)
        if run is None or run.project_id != project_id:
            raise InvalidConfiguration("Run 不存在")
        row = AiBusinessFeedback(
            project_id=project_id,
            actor_id=actor_id,
            scene_key=scene_key,
            run_id=run_id,
            candidate_id=candidate_id,
            capability_id=run.capability_id,
            capability_version=run.capability_version,
            verdict=verdict,
            adoption=adoption,
            reason=reason,
            edited_summary=edited_summary,
        )
        db.add(row)
        await db.flush()
        await db.refresh(row)
        return {
            "feedback_id": str(row.id),
            "business_number": row.business_number,
            "run_id": str(row.run_id),
            "scene_key": row.scene_key,
            "verdict": row.verdict,
            "adoption": row.adoption,
        }


async def trace_by_business_object(
    db: AsyncSession, project_id: UUID, object_type: str, object_id: str
) -> list[dict[str, Any]]:
    """按业务对象反查：候选、Run、Scene、Capability 版本与采用结果。"""
    rows = await db.execute(
        select(AiBusinessLink, AiBusinessCandidate, AiRun)
        .join(AiBusinessCandidate, AiBusinessCandidate.id == AiBusinessLink.candidate_id)
        .join(AiRun, AiRun.id == AiBusinessCandidate.run_id)
        .where(
            AiBusinessLink.project_id == project_id,
            AiBusinessLink.object_type == object_type,
            AiBusinessLink.object_id == object_id,
        )
        .order_by(AiBusinessLink.created_at.desc())
    )
    traces: list[dict[str, Any]] = []
    for link, candidate, run in rows:
        feedback = await db.scalar(
            select(func.count())
            .select_from(AiBusinessFeedback)
            .where(AiBusinessFeedback.run_id == run.id)
        )
        traces.append(
            {
                "business_object": {"type": link.object_type, "id": link.object_id},
                "candidate_id": str(candidate.id),
                "candidate_number": candidate.business_number,
                "candidate_status": candidate.status,
                "scene_key": candidate.scene_key,
                "scene_version": candidate.scene_version,
                "capability_id": str(candidate.capability_id),
                "capability_version": candidate.capability_version,
                "run_id": str(run.id),
                "run_status": run.status,
                "input": run.input,
                "output": run.output,
                "adopted_refs": candidate.adopted_refs,
                "feedback_count": feedback or 0,
                "traced_at": datetime.now(UTC).isoformat(),
            }
        )
    return traces
