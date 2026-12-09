"""评测服务：数据集、实验执行、结果汇总、版本回归与质量门禁。"""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from .application import CapabilityService
from .contracts import InvalidConfiguration, NotPublished
from .evaluators import EvaluatorOutcome, EvaluatorType, evaluate, validate_config
from .models import (
    AiEvalDataset,
    AiEvalDatasetVersion,
    AiEvalExperiment,
    AiEvalResult,
    AiEvalSample,
    AiEvaluator,
    AiQualityCheck,
    AiQualityPolicy,
    AiRun,
    EvalResultStatus,
    EvalVersionStage,
    ExperimentStatus,
    RunStatus,
)

MAX_SAMPLES = 200
MAX_REPETITIONS = 5
MAX_EVALUATORS = 10
DEFAULT_TIMEOUT_SECONDS = 600


# ---------------------------------------------------------------------------
# Dataset
# ---------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class DatasetRef:
    dataset_id: UUID
    version: int
    version_id: UUID


class DatasetService:
    def __init__(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        self._sessions = sessions

    async def create(
        self, db: AsyncSession, project_id: UUID, owner_id: UUID, name: str, description: str | None
    ) -> tuple[AiEvalDataset, AiEvalDatasetVersion]:
        dataset = AiEvalDataset(
            project_id=project_id, owner_id=owner_id, name=name, description=description
        )
        db.add(dataset)
        await db.flush()
        version = AiEvalDatasetVersion(
            dataset_id=dataset.id, version=1, stage=EvalVersionStage.DRAFT
        )
        db.add(version)
        await db.flush()
        await db.refresh(dataset)
        await db.refresh(version)
        return dataset, version

    async def new_version(
        self, db: AsyncSession, project_id: UUID, dataset_id: UUID, notes: str | None
    ) -> AiEvalDatasetVersion:
        dataset = await db.scalar(
            select(AiEvalDataset).where(
                AiEvalDataset.id == dataset_id, AiEvalDataset.project_id == project_id
            )
        )
        if dataset is None:
            raise InvalidConfiguration("数据集不存在")
        current = await db.scalar(
            select(func.max(AiEvalDatasetVersion.version)).where(
                AiEvalDatasetVersion.dataset_id == dataset_id
            )
        )
        version = AiEvalDatasetVersion(
            dataset_id=dataset_id,
            version=(current or 0) + 1,
            stage=EvalVersionStage.DRAFT,
            notes=notes,
        )
        db.add(version)
        await db.flush()
        await db.refresh(version)
        return version

    async def publish_version(
        self, db: AsyncSession, project_id: UUID, version_id: UUID
    ) -> AiEvalDatasetVersion:
        row = await db.scalar(
            select(AiEvalDatasetVersion)
            .join(AiEvalDataset, AiEvalDataset.id == AiEvalDatasetVersion.dataset_id)
            .where(
                AiEvalDatasetVersion.id == version_id,
                AiEvalDataset.project_id == project_id,
            )
            .with_for_update()
        )
        if row is None:
            raise InvalidConfiguration("数据集版本不存在")
        row.stage = EvalVersionStage.PUBLISHED
        await db.flush()
        await db.refresh(row)
        return row

    async def add_samples(
        self,
        db: AsyncSession,
        project_id: UUID,
        version_id: UUID,
        samples: list[dict[str, Any]],
    ) -> int:
        version = await db.scalar(
            select(AiEvalDatasetVersion)
            .join(AiEvalDataset, AiEvalDataset.id == AiEvalDatasetVersion.dataset_id)
            .where(AiEvalDatasetVersion.id == version_id, AiEvalDataset.project_id == project_id)
        )
        if version is None:
            raise InvalidConfiguration("数据集版本不存在")
        if version.stage == EvalVersionStage.PUBLISHED:
            raise InvalidConfiguration("已发布的数据集版本不可修改，请创建新版本")
        if len(samples) > MAX_SAMPLES:
            raise InvalidConfiguration(f"单次最多 {MAX_SAMPLES} 条样本")
        current = await db.scalar(
            select(func.max(AiEvalSample.ordinal)).where(
                AiEvalSample.dataset_version_id == version_id
            )
        )
        start = (current or 0) + 1
        created = 0
        for offset, spec in enumerate(samples):
            spec_map: dict[str, Any] = spec
            db.add(
                AiEvalSample(
                    dataset_version_id=version_id,
                    ordinal=start + offset,
                    name=str(spec_map.get("name") or f"sample-{start + offset}"),
                    input=dict(spec_map.get("input") or {}),
                    reference_output=spec_map.get("reference_output"),
                    expected=dict(spec_map.get("expected") or {}),
                    category=str(spec_map.get("category") or "general"),
                    tags=list(spec_map.get("tags") or []),
                    source=str(spec_map.get("source") or "manual"),
                    source_run_id=_uuid_or_none(spec_map.get("source_run_id")),
                    review_status=str(spec_map.get("review_status") or "approved"),
                )
            )
            created += 1
        await db.flush()
        return created

    async def samples(self, db: AsyncSession, version_id: UUID) -> list[AiEvalSample]:
        rows = await db.scalars(
            select(AiEvalSample)
            .where(AiEvalSample.dataset_version_id == version_id)
            .order_by(AiEvalSample.ordinal)
            .limit(MAX_SAMPLES)
        )
        return list(rows)

    async def suggest_from_runs(
        self,
        db: AsyncSession,
        project_id: UUID,
        capability_id: UUID,
        limit: int = 20,
    ) -> list[dict[str, Any]]:
        """从授权历史 Run 生成待审核样本（实际输出不作为参考答案）。"""
        rows = await db.scalars(
            select(AiRun)
            .where(
                AiRun.project_id == project_id,
                AiRun.capability_id == capability_id,
                AiRun.status == RunStatus.SUCCEEDED,
            )
            .order_by(AiRun.created_at.desc())
            .limit(min(limit, 50))
        )
        suggestions: list[dict[str, Any]] = []
        for run in rows:
            suggestions.append(
                {
                    "name": f"run-{run.business_number}",
                    "input": run.input or {},
                    "reference_output": None,
                    "expected": {},
                    "source": "run_import",
                    "source_run_id": str(run.id),
                    "review_status": "pending_review",
                }
            )
        return suggestions


def _uuid_or_none(value: Any) -> UUID | None:
    if not value:
        return None
    try:
        return UUID(str(value))
    except ValueError:
        return None


# ---------------------------------------------------------------------------
# Evaluator
# ---------------------------------------------------------------------------


class EvaluatorService:
    def __init__(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        self._sessions = sessions

    async def create(
        self,
        db: AsyncSession,
        project_id: UUID,
        owner_id: UUID,
        name: str,
        type_: str,
        config: dict[str, Any],
    ) -> AiEvaluator:
        validate_config(type_, config)
        row = AiEvaluator(
            project_id=project_id,
            owner_id=owner_id,
            name=name,
            type=type_,
            config=config,
            version=1,
        )
        db.add(row)
        await db.flush()
        await db.refresh(row)
        return row

    async def get(self, db: AsyncSession, project_id: UUID, evaluator_id: UUID) -> AiEvaluator:
        row = await db.scalar(
            select(AiEvaluator).where(
                AiEvaluator.id == evaluator_id, AiEvaluator.project_id == project_id
            )
        )
        if row is None:
            raise InvalidConfiguration("评测器不存在")
        return row

    async def snapshot(
        self, db: AsyncSession, project_id: UUID, evaluator_ids: list[UUID]
    ) -> list[dict[str, Any]]:
        """锁定评测器版本与配置，供实验与结果追溯。"""
        if len(evaluator_ids) > MAX_EVALUATORS:
            raise InvalidConfiguration(f"单次最多 {MAX_EVALUATORS} 个评测器")
        snapshot: list[dict[str, Any]] = []
        for evaluator_id in evaluator_ids:
            row = await self.get(db, project_id, evaluator_id)
            if not row.enabled:
                raise InvalidConfiguration(f"评测器已停用: {row.name}")
            snapshot.append(
                {
                    "id": str(row.id),
                    "name": row.name,
                    "type": row.type,
                    "version": row.version,
                    "config": row.config or {},
                    "config_fingerprint": _fingerprint(row.config or {}),
                }
            )
        return snapshot


def fingerprint_of(payload: Any) -> str:
    """公开的稳定指纹（评测器配置与草稿证据均使用）。"""
    return _fingerprint(payload)


def _fingerprint(payload: Any) -> str:
    return hashlib.sha256(
        json.dumps(payload, sort_keys=True, ensure_ascii=False, default=str).encode()
    ).hexdigest()


# ---------------------------------------------------------------------------
# Experiment
# ---------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class ExperimentRequest:
    project_id: UUID
    actor_id: UUID
    name: str
    capability_id: UUID
    dataset_version_id: UUID
    evaluator_ids: list[UUID]
    repetitions: int = 1
    concurrency: int = 1
    baseline_experiment_id: UUID | None = None


def clamp_budget(repetitions: int, concurrency: int) -> tuple[int, int]:
    reps = max(1, min(repetitions, MAX_REPETITIONS))
    conc = max(1, min(concurrency, 4))
    return reps, conc


class ExperimentService:
    def __init__(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        self._sessions = sessions

    async def create(self, db: AsyncSession, request: ExperimentRequest) -> AiEvalExperiment:
        capabilities = CapabilityService(self._sessions)
        try:
            await capabilities.get(db, request.project_id, request.capability_id)
            published = await capabilities.published_version(db, request.capability_id)
        except NotPublished:
            raise InvalidConfiguration("Capability 未发布，无法评测") from None

        version = await db.scalar(
            select(AiEvalDatasetVersion)
            .join(AiEvalDataset, AiEvalDataset.id == AiEvalDatasetVersion.dataset_id)
            .where(
                AiEvalDatasetVersion.id == request.dataset_version_id,
                AiEvalDataset.project_id == request.project_id,
            )
        )
        if version is None:
            raise InvalidConfiguration("数据集版本不存在")
        if version.stage != EvalVersionStage.PUBLISHED:
            raise InvalidConfiguration("仅已发布的数据集版本可用于实验")

        evaluators = await EvaluatorService(self._sessions).snapshot(
            db, request.project_id, request.evaluator_ids
        )
        reps, conc = clamp_budget(request.repetitions, request.concurrency)
        experiment = AiEvalExperiment(
            project_id=request.project_id,
            actor_id=request.actor_id,
            name=request.name,
            capability_id=request.capability_id,
            capability_version=published.version,
            dataset_version_id=request.dataset_version_id,
            evaluators=evaluators,
            repetitions=reps,
            concurrency=conc,
            status=ExperimentStatus.QUEUED,
            baseline_experiment_id=request.baseline_experiment_id,
        )
        db.add(experiment)
        await db.flush()
        await db.refresh(experiment)
        return experiment


# ---------------------------------------------------------------------------
# 执行（Worker 调用；内联调用 Provider，避免自等待死锁）
# ---------------------------------------------------------------------------


async def run_experiment(sessions: async_sessionmaker[AsyncSession], experiment_id: UUID) -> None:
    from .contracts import ExecutionRequest
    from .providers import PROVIDERS

    async with sessions() as db:
        experiment = await db.get(AiEvalExperiment, experiment_id)
        if experiment is None:
            return
        if experiment.status == ExperimentStatus.CANCEL_REQUESTED:
            async with sessions.begin() as tdb:
                row = await tdb.get(AiEvalExperiment, experiment_id)
                if row is not None:
                    row.status = ExperimentStatus.CANCELLED
                    row.finished_at = datetime.now(UTC)
            return
        samples = list(
            await db.scalars(
                select(AiEvalSample)
                .where(AiEvalSample.dataset_version_id == experiment.dataset_version_id)
                .order_by(AiEvalSample.ordinal)
                .limit(MAX_SAMPLES)
            )
        )
        evaluators: list[dict[str, Any]] = list(experiment.evaluators or [])
        capability_version = experiment.capability_version
        project_id = experiment.project_id
        actor_id = experiment.actor_id
        capability_id = experiment.capability_id
        repetitions = experiment.repetitions
        provider = PROVIDERS["agno"]

    async with sessions.begin() as db:
        row = await db.get(AiEvalExperiment, experiment_id)
        if row is not None:
            row.status = ExperimentStatus.RUNNING
            await db.flush()

    # 能力快照（含输出 schema）用于 Schema 评测
    async with sessions() as db:
        from .runtime import resolve_execution

        placeholder = AiRun(
            project_id=project_id,
            actor_id=actor_id,
            capability_id=capability_id,
            capability_version=capability_version,
            provider="agno",
            input={},
        )
        resolved = await resolve_execution(db, placeholder)
        output_schema = dict(resolved.output_schema or {})

    total = len(samples) * repetitions
    completed = 0
    passed = 0
    evaluator_failures = 0
    ai_failures = 0
    cancelled = False

    for sample in samples:
        if cancelled:
            break
        for repetition in range(1, repetitions + 1):
            async with sessions() as db:
                current = await db.get(AiEvalExperiment, experiment_id)
                if current is not None and current.status == ExperimentStatus.CANCEL_REQUESTED:
                    cancelled = True
                    break

            # 每个样本创建正式 Run（真实执行，可追溯）
            async with sessions() as db:
                run = AiRun(
                    project_id=project_id,
                    actor_id=actor_id,
                    capability_id=capability_id,
                    capability_version=capability_version,
                    provider="agno",
                    input=dict(sample.input or {}),
                    status=RunStatus.RUNNING,
                )
                db.add(run)
                await db.flush()
                await db.refresh(run)
                run_id = run.id
                await db.commit()

            status = EvalResultStatus.PASSED
            outcome_list: list[EvaluatorOutcome] = []
            output: dict[str, Any] = {}
            duration_ms = 0
            usage: dict[str, Any] = {}
            try:
                async with sessions() as db:
                    run_row = await db.get(AiRun, run_id)
                    assert run_row is not None
                    resolved_run = await resolve_execution(db, run_row)
                    request = ExecutionRequest(
                        resolved=resolved_run,
                        input=dict(sample.input or {}),
                        project_id=project_id,
                        actor_id=actor_id,
                    )
                    result = await provider.execute(request)
                output = dict(result.output or {})
                usage = dict(result.usage or {})
                duration_ms = int(usage.get("duration_ms") or 0)

                async with sessions.begin() as db:
                    run_row = await db.get(AiRun, run_id)
                    if run_row is not None:
                        if result.succeeded:
                            run_row.status = RunStatus.SUCCEEDED
                            run_row.output = output
                        else:
                            run_row.status = RunStatus.FAILED
                            run_row.error_code = result.error_code
                            run_row.error_message = result.error_message
                        run_row.usage = usage
                        await db.flush()

                if not result.succeeded:
                    status = EvalResultStatus.AI_FAILED
                    ai_failures += 1
                else:
                    for evaluator in evaluators:
                        outcome = evaluate(
                            evaluator,
                            output=output,
                            sample={
                                "input": sample.input or {},
                                "reference_output": sample.reference_output,
                                "expected": sample.expected or {},
                            },
                            capability_output_schema=output_schema,
                        )
                        outcome_list.append(outcome)
                    if any(o.evaluator_error for o in outcome_list):
                        evaluator_failures += 1
                        status = EvalResultStatus.EVALUATOR_FAILED
                    elif any(o.pending_human for o in outcome_list):
                        status = EvalResultStatus.PENDING_HUMAN
                    elif any(o.type == EvaluatorType.SCHEMA and not o.passed for o in outcome_list):
                        status = EvalResultStatus.SCHEMA_FAILED
                    elif not all(o.passed for o in outcome_list):
                        status = EvalResultStatus.QUALITY_FAILED
                    if status == EvalResultStatus.PASSED:
                        passed += 1
            except Exception as exc:  # noqa: BLE001
                status = EvalResultStatus.EVALUATOR_FAILED
                evaluator_failures += 1
                outcome_list.append(
                    EvaluatorOutcome(
                        evaluator_id="runtime",
                        type="runtime",
                        passed=False,
                        score=None,
                        reasons=[f"执行异常: {type(exc).__name__}"],
                        evaluator_error="runtime_exception",
                    )
                )

            completed += 1
            async with sessions.begin() as db:
                db.add(
                    AiEvalResult(
                        experiment_id=experiment_id,
                        sample_id=sample.id,
                        repetition=repetition,
                        run_id=run_id,
                        status=status,
                        scores={
                            o.evaluator_id: {"type": o.type, "passed": o.passed, "score": o.score}
                            for o in outcome_list
                        },
                        reasons=[
                            {"evaluator_id": o.evaluator_id, "reason": reason}
                            for o in outcome_list
                            for reason in o.reasons
                        ],
                        output=output,
                        duration_ms=duration_ms,
                        usage=usage,
                        evaluator_snapshot={
                            o.evaluator_id: o.usage for o in outcome_list if o.usage
                        },
                    )
                )
                row = await db.get(AiEvalExperiment, experiment_id)
                if row is not None:
                    row.progress = int(completed * 100 / max(total, 1))
                await db.flush()

    # 汇总（明确分母与缺失值规则）
    summary = {
        "total_planned": total,
        "executed": completed,
        "passed": passed,
        "failed": completed - passed,
        "ai_failed": ai_failures,
        "evaluator_failed": evaluator_failures,
        "not_run": max(total - completed, 0),
        "pass_rate": round(passed / completed, 4) if completed else None,
        "pass_rate_denominator": completed,
        "missing_policy": "未执行样本不计入通过率分母，单独统计 not_run",
        "repetitions": repetitions,
    }
    final_status = (
        ExperimentStatus.CANCELLED
        if cancelled
        else (
            ExperimentStatus.SUCCEEDED
            if completed and evaluator_failures == 0
            else ExperimentStatus.FAILED
        )
    )
    async with sessions.begin() as db:
        row = await db.get(AiEvalExperiment, experiment_id)
        if row is None:
            return
        if row.status == ExperimentStatus.CANCEL_REQUESTED:
            row.status = ExperimentStatus.CANCELLED
        else:
            row.status = final_status
        row.summary = summary
        row.progress = 100 if not cancelled else row.progress
        row.finished_at = datetime.now(UTC)
        if final_status == ExperimentStatus.FAILED:
            row.error_code = "evaluator_failed"
            row.error_message = "评测器执行失败，结果不能用于质量判定"
        await db.flush()


# ---------------------------------------------------------------------------
# 回归比较
# ---------------------------------------------------------------------------


async def compare_experiments(
    db: AsyncSession, project_id: UUID, baseline_id: UUID, candidate_id: UUID
) -> dict[str, Any]:
    baseline = await db.get(AiEvalExperiment, baseline_id)
    candidate = await db.get(AiEvalExperiment, candidate_id)
    if baseline is None or candidate is None:
        raise InvalidConfiguration("实验不存在")
    if baseline.project_id != project_id or candidate.project_id != project_id:
        raise InvalidConfiguration("实验不存在")
    if baseline.dataset_version_id != candidate.dataset_version_id:
        raise InvalidConfiguration("数据集版本不同，不可比较质量提升")
    if _evaluator_signature(baseline) != _evaluator_signature(candidate):
        raise InvalidConfiguration("评测器配置不同，不可比较质量提升")

    async def results(experiment_id: UUID) -> dict[UUID, AiEvalResult]:
        rows = await db.scalars(
            select(AiEvalResult).where(AiEvalResult.experiment_id == experiment_id)
        )
        aggregated: dict[UUID, AiEvalResult] = {}
        for row in rows:
            aggregated[row.sample_id] = row
        return aggregated

    base_results = await results(baseline_id)
    cand_results = await results(candidate_id)
    regressed = [
        str(sample_id)
        for sample_id, row in base_results.items()
        if row.status == EvalResultStatus.PASSED
        and cand_results.get(sample_id) is not None
        and cand_results[sample_id].status != EvalResultStatus.PASSED
    ]
    newly_failed = [
        str(sample_id)
        for sample_id, row in cand_results.items()
        if row.status != EvalResultStatus.PASSED and sample_id not in base_results
    ]
    fixed = [
        str(sample_id)
        for sample_id, row in cand_results.items()
        if row.status == EvalResultStatus.PASSED
        and base_results.get(sample_id) is not None
        and base_results[sample_id].status != EvalResultStatus.PASSED
    ]

    def tokens(results_map: dict[UUID, AiEvalResult]) -> tuple[int, int]:
        prompt = sum(
            int((row.usage or {}).get("input_tokens") or 0) for row in results_map.values()
        )
        completion = sum(
            int((row.usage or {}).get("output_tokens") or 0) for row in results_map.values()
        )
        return prompt, completion

    base_tokens, cand_tokens = tokens(base_results), tokens(cand_results)
    return {
        "baseline": {"experiment_id": str(baseline_id), "summary": baseline.summary},
        "candidate": {"experiment_id": str(candidate_id), "summary": candidate.summary},
        "dataset_version_id": str(baseline.dataset_version_id),
        "evaluators": json.loads(_evaluator_signature(baseline)),
        "pass_rate_delta": _delta(
            (candidate.summary or {}).get("pass_rate"), (baseline.summary or {}).get("pass_rate")
        ),
        "regressed_samples": regressed,
        "fixed_samples": fixed,
        "newly_failed_samples": newly_failed,
        "tokens": {
            "baseline": {"input": base_tokens[0], "output": base_tokens[1]},
            "candidate": {"input": cand_tokens[0], "output": cand_tokens[1]},
        },
        "note": "LLM Judge 结果非绝对事实；仅比较同一数据集版本与同一评测器配置",
    }


def _evaluator_signature(experiment: AiEvalExperiment) -> str:
    normalized = sorted(
        (
            {
                "id": item.get("id"),
                "version": item.get("version"),
                "config_fingerprint": item.get("config_fingerprint"),
            }
            for item in (experiment.evaluators or [])
        ),
        key=lambda item: str(item.get("id")),
    )
    return json.dumps(normalized, sort_keys=True)


def _delta(candidate: Any, baseline: Any) -> float | None:
    if not isinstance(candidate, (int, float)) or not isinstance(baseline, (int, float)):
        return None
    return round(float(candidate) - float(baseline), 4)


# ---------------------------------------------------------------------------
# 质量门禁
# ---------------------------------------------------------------------------


class QualityGate:
    def __init__(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        self._sessions = sessions

    async def policy(
        self, db: AsyncSession, project_id: UUID, capability_id: UUID
    ) -> AiQualityPolicy | None:
        return await db.scalar(
            select(AiQualityPolicy).where(
                AiQualityPolicy.project_id == project_id,
                AiQualityPolicy.capability_id == capability_id,
            )
        )

    async def upsert_policy(
        self,
        db: AsyncSession,
        project_id: UUID,
        capability_id: UUID,
        actor_id: UUID,
        *,
        enabled: bool,
        min_pass_rate: int,
        required_evaluators: list[UUID],
        max_regression: int,
        require_human: bool,
    ) -> AiQualityPolicy:
        if not 0 <= min_pass_rate <= 100:
            raise InvalidConfiguration("min_pass_rate 必须在 0-100")
        if not 0 <= max_regression <= 100:
            raise InvalidConfiguration("max_regression 必须在 0-100")
        row = await self.policy(db, project_id, capability_id)
        if row is None:
            row = AiQualityPolicy(
                project_id=project_id,
                capability_id=capability_id,
                created_by=actor_id,
                version=1,
            )
            db.add(row)
        else:
            row.version += 1
        row.enabled = enabled
        row.min_pass_rate = min_pass_rate
        row.required_evaluators = [str(item) for item in required_evaluators]
        row.max_regression = max_regression
        row.require_human = require_human
        await db.flush()
        await db.refresh(row)
        return row

    async def draft_fingerprint(
        self,
        db: AsyncSession,
        project_id: UUID,
        capability_id: UUID,
        model_resource_id: UUID | None = None,
    ) -> str:
        """草稿修订 + 传递依赖 + 模型配置的指纹：任一变化都会使旧证据失效。

        Dataset / Evaluator 版本由 AiQualityCheck 记录的 experiment_id 锁定
        （实验已冻结 dataset_version_id 与 evaluator 快照），门禁策略版本单独记录。
        """
        capabilities = CapabilityService(self._sessions)
        capability = await capabilities.get(db, project_id, capability_id)
        payload: dict[str, Any] = {
            "capability_id": str(capability.id),
            "execution_type": capability.execution_type,
            "input_schema": capability.input_schema,
            "output_schema": capability.output_schema,
            "asset_id": str(capability.asset_id) if capability.asset_id else None,
        }
        if capability.asset_id is not None:
            from .application import AssetService

            assets = AssetService(self._sessions)
            versions = await assets.versions(db, capability.asset_id)
            if versions:
                latest = versions[0]
                payload["asset_version"] = latest.version
                payload["asset_config"] = latest.config_snapshot

        # 传递依赖与模型配置以「最近一次正式发布」为准（即再次发布将继承的快照）
        try:
            published = await capabilities.published_version(db, capability_id)
        except NotPublished:
            published = None
        if published is not None:
            payload["published_version"] = published.version
            payload["dependencies"] = published.dependencies or {}
            payload["published_asset_version"] = published.asset_version
            payload["model_resource_id"] = (
                str(model_resource_id)
                if model_resource_id is not None
                else (str(published.model_resource_id) if published.model_resource_id else None)
            )
        else:
            payload["model_resource_id"] = (
                str(model_resource_id) if model_resource_id is not None else None
            )
        return _fingerprint(payload)

    async def evaluate(
        self,
        db: AsyncSession,
        project_id: UUID,
        capability_id: UUID,
        experiment_id: UUID,
        *,
        actor_id: UUID,
        record: bool = True,
        model_resource_id: UUID | None = None,
    ) -> dict[str, Any]:
        policy = await self.policy(db, project_id, capability_id)
        if policy is None or not policy.enabled:
            return {"enforced": False, "passed": True, "reason": "no_policy"}

        experiment = await db.get(AiEvalExperiment, experiment_id)
        if experiment is None or experiment.project_id != project_id:
            return self._reject(db, project_id, capability_id, policy, "experiment_missing")
        if experiment.capability_id != capability_id:
            return self._reject(db, project_id, capability_id, policy, "capability_mismatch")
        if experiment.status != ExperimentStatus.SUCCEEDED:
            # 评测器失败/取消：不得判为通过
            return self._reject(db, project_id, capability_id, policy, "experiment_not_succeeded")

        summary: dict[str, Any] = experiment.summary or {}
        pass_rate = summary.get("pass_rate")
        if not isinstance(pass_rate, (int, float)):
            return self._reject(db, project_id, capability_id, policy, "no_results")
        executed = int(summary.get("executed") or 0)
        not_run = int(summary.get("not_run") or 0)
        if executed == 0:
            return self._reject(db, project_id, capability_id, policy, "no_executed_samples")
        if not_run > 0:
            return self._reject(
                db, project_id, capability_id, policy, f"incomplete_coverage:not_run={not_run}"
            )
        sample_total = int(
            await db.scalar(
                select(func.count())
                .select_from(AiEvalSample)
                .where(AiEvalSample.dataset_version_id == experiment.dataset_version_id)
            )
            or 0
        )
        planned = int(summary.get("total_planned") or 0)
        required = sample_total * int(experiment.repetitions or 1)
        if sample_total == 0 or executed < required or planned < required:
            return self._reject(
                db,
                project_id,
                capability_id,
                policy,
                f"incomplete_coverage:executed={executed}/{required}",
            )
        if round(float(pass_rate) * 100) < policy.min_pass_rate:
            return self._reject(
                db,
                project_id,
                capability_id,
                policy,
                f"pass_rate {round(float(pass_rate) * 100)}% < {policy.min_pass_rate}%",
            )

        required = {str(item) for item in (policy.required_evaluators or [])}
        present = {str(item.get("id")) for item in (experiment.evaluators or [])}
        missing = required - present
        if missing:
            return self._reject(
                db, project_id, capability_id, policy, f"missing_evaluators:{sorted(missing)}"
            )
        if policy.require_human:
            human_ok = await db.scalar(
                select(func.count())
                .select_from(AiEvalResult)
                .where(
                    AiEvalResult.experiment_id == experiment_id,
                    AiEvalResult.status == EvalResultStatus.PASSED,
                )
            )
            if not human_ok:
                return self._reject(db, project_id, capability_id, policy, "human_review_required")

        fingerprint = await self.draft_fingerprint(db, project_id, capability_id, model_resource_id)
        details = {
            "experiment_id": str(experiment_id),
            "pass_rate": pass_rate,
            "min_pass_rate": policy.min_pass_rate,
            "executed": summary.get("executed"),
            "policy_version": policy.version,
            "fingerprint": fingerprint,
        }
        if record:
            db.add(
                AiQualityCheck(
                    project_id=project_id,
                    capability_id=capability_id,
                    policy_version=policy.version,
                    experiment_id=experiment_id,
                    fingerprint=fingerprint,
                    passed=True,
                    details=details,
                )
            )
            await db.flush()
        return {"enforced": True, "passed": True, "reason": "ok", "details": details}

    def _reject(
        self,
        db: AsyncSession,
        project_id: UUID,
        capability_id: UUID,
        policy: AiQualityPolicy,
        reason: str,
    ) -> dict[str, Any]:
        return {
            "enforced": True,
            "passed": False,
            "reason": reason,
            "policy_version": policy.version,
            "denominator_note": "未执行样本不计入通过率；评测器失败直接阻断",
        }

    async def verify_for_publish(
        self,
        db: AsyncSession,
        project_id: UUID,
        capability_id: UUID,
        model_resource_id: UUID | None = None,
    ) -> None:
        """发布前校验：策略启用时必须存在匹配当前指纹的通过证据。"""
        policy = await self.policy(db, project_id, capability_id)
        if policy is None or not policy.enabled:
            return
        fingerprint = await self.draft_fingerprint(db, project_id, capability_id, model_resource_id)
        row = await db.scalar(
            select(AiQualityCheck)
            .where(
                AiQualityCheck.capability_id == capability_id,
                AiQualityCheck.project_id == project_id,
                AiQualityCheck.passed.is_(True),
                AiQualityCheck.fingerprint == fingerprint,
                AiQualityCheck.policy_version == policy.version,
            )
            .order_by(AiQualityCheck.created_at.desc())
            .limit(1)
        )
        if row is None:
            raise InvalidConfiguration(
                "质量门禁未通过或评测证据已失效（草稿/依赖/策略变化后需重新评测）"
            )


async def submit_human_review(
    sessions: async_sessionmaker[AsyncSession],
    *,
    project_id: UUID,
    actor_id: UUID,
    result_id: UUID,
    verdict: str,
    score: int | None,
    reason: str | None,
) -> dict[str, Any]:
    """人工评价：仅对 pending_human 结果生效，落库并推进状态。"""
    if verdict not in {"pass", "fail"}:
        raise InvalidConfiguration("verdict 仅支持 pass/fail")
    if score is not None and not 0 <= score <= 10:
        raise InvalidConfiguration("score 必须在 0-10")

    async with sessions.begin() as db:
        result = await db.get(AiEvalResult, result_id, with_for_update=True)
        if result is None:
            raise InvalidConfiguration("评测结果不存在")
        experiment = await db.get(AiEvalExperiment, result.experiment_id)
        if experiment is None or experiment.project_id != project_id:
            raise InvalidConfiguration("评测结果不存在")
        if result.status != EvalResultStatus.PENDING_HUMAN:
            raise InvalidConfiguration("该结果不处于待人工评价状态")

        result.human_verdict = verdict
        result.human_score = score
        result.human_reason = reason
        result.reviewed_by = actor_id
        result.reviewed_at = datetime.now(UTC)
        result.status = (
            EvalResultStatus.PASSED if verdict == "pass" else EvalResultStatus.QUALITY_FAILED
        )
        await db.flush()

        # 重新聚合实验汇总，保持与结果一致
        rows = await db.scalars(
            select(AiEvalResult).where(AiEvalResult.experiment_id == experiment.id)
        )
        all_results = list(rows)
        passed = sum(1 for row in all_results if row.status == EvalResultStatus.PASSED)
        executed = len(all_results)
        experiment.summary = {
            **(experiment.summary or {}),
            "executed": executed,
            "passed": passed,
            "failed": executed - passed,
            "pass_rate": round(passed / executed, 4) if executed else None,
            "pass_rate_denominator": executed,
            "human_reviewed": sum(1 for row in all_results if row.reviewed_at is not None),
            "missing_policy": "未执行样本不计入通过率分母，单独统计 not_run",
        }
        await db.flush()
        return {
            "result_id": str(result.id),
            "experiment_id": str(experiment.id),
            "status": result.status,
            "human_verdict": result.human_verdict,
            "human_score": result.human_score,
            "reviewed_by": str(result.reviewed_by),
        }
