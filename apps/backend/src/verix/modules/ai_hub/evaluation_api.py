"""评测与观测 HTTP 路由：数据集、评测器、实验、回归、质量门禁、统计。"""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from verix.core.errors import ErrorResponse
from verix.core.http_auth import Token

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Notes = Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)]


class DatasetCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    name: Name
    description: Notes | None = None


class DatasetVersionCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    notes: Notes | None = None


class SampleSpec(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Name | None = None
    input: dict[str, Any] = Field(default_factory=dict)
    reference_output: dict[str, Any] | None = None
    expected: dict[str, Any] = Field(default_factory=dict)
    category: str = Field(default="general", max_length=40)
    tags: list[str] = Field(default_factory=list)
    source: str = Field(default="manual", max_length=40)
    source_run_id: UUID | None = None
    review_status: str = Field(default="approved", max_length=20)


class SamplesCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    samples: list[SampleSpec] = Field(min_length=1, max_length=200)


class EvaluatorCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    name: Name
    type: str = Field(pattern="^(schema|rule|reference|llm_judge|human)$")
    config: dict[str, Any] = Field(default_factory=dict)


class ExperimentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    name: Name
    capability_id: UUID
    dataset_version_id: UUID
    evaluator_ids: list[UUID] = Field(min_length=1, max_length=10)
    repetitions: int = Field(default=1, ge=1, le=5)
    concurrency: int = Field(default=1, ge=1, le=4)
    baseline_experiment_id: UUID | None = None


class PolicyUpsert(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    capability_id: UUID
    enabled: bool = True
    min_pass_rate: int = Field(default=100, ge=0, le=100)
    required_evaluators: list[UUID] = Field(default_factory=list[UUID], max_length=10)
    max_regression: int = Field(default=0, ge=0, le=100)
    require_human: bool = False


class HumanReviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    verdict: str = Field(pattern="^(pass|fail)$")
    score: int | None = Field(default=None, ge=0, le=10)
    reason: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None = None


class QualityCheckRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project_id: UUID
    capability_id: UUID
    experiment_id: UUID
    model_resource_id: UUID | None = None


def evaluation_router(
    sessions_for: Callable[[Request], async_sessionmaker[AsyncSession]],
    require: Callable[[Request, str, str], Awaitable[Any]],
    assert_project: Callable[[Request, Any, UUID], Awaitable[None]],
    create_dataset: Callable[[Request, str, DatasetCreate], Awaitable[dict[str, Any]]],
    list_datasets: Callable[[Request, str, UUID], Awaitable[list[dict[str, Any]]]],
    dataset_detail: Callable[[Request, str, UUID, UUID], Awaitable[dict[str, Any]]],
    new_version: Callable[
        [Request, str, UUID, UUID, DatasetVersionCreate], Awaitable[dict[str, Any]]
    ],
    publish_version: Callable[[Request, str, UUID, UUID], Awaitable[dict[str, Any]]],
    add_samples: Callable[[Request, str, UUID, UUID, SamplesCreate], Awaitable[dict[str, Any]]],
    list_samples: Callable[[Request, str, UUID, UUID, int, int], Awaitable[dict[str, Any]]],
    suggest_samples: Callable[[Request, str, UUID, UUID], Awaitable[list[dict[str, Any]]]],
    create_evaluator: Callable[[Request, str, EvaluatorCreate], Awaitable[dict[str, Any]]],
    list_evaluators: Callable[[Request, str, UUID], Awaitable[list[dict[str, Any]]]],
    create_experiment: Callable[[Request, str, ExperimentCreate], Awaitable[dict[str, Any]]],
    list_experiments: Callable[[Request, str, UUID, int, int], Awaitable[dict[str, Any]]],
    experiment_detail: Callable[[Request, str, UUID, UUID], Awaitable[dict[str, Any]]],
    list_results: Callable[[Request, str, UUID, UUID, int, int], Awaitable[dict[str, Any]]],
    cancel_experiment: Callable[[Request, str, UUID, UUID], Awaitable[dict[str, Any]]],
    compare: Callable[[Request, str, UUID, UUID, UUID], Awaitable[dict[str, Any]]],
    upsert_policy: Callable[[Request, str, PolicyUpsert], Awaitable[dict[str, Any]]],
    get_policy: Callable[[Request, str, UUID, UUID], Awaitable[dict[str, Any] | None]],
    run_quality_check: Callable[[Request, str, QualityCheckRequest], Awaitable[dict[str, Any]]],
    stats: Callable[[Request, str, UUID, str], Awaitable[dict[str, Any]]],
    review_human: Callable[[Request, str, UUID, HumanReviewRequest], Awaitable[dict[str, Any]]],
) -> APIRouter:
    router = APIRouter(
        prefix="/ai/eval",
        tags=["ai-evaluation"],
        responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}},
    )

    # ---- Datasets ----
    @router.post("/datasets", status_code=201)
    async def dataset_create(request: Request, token: Token, data: DatasetCreate) -> dict[str, Any]:
        return await create_dataset(request, token, data)

    @router.get("/datasets")
    async def dataset_list(
        request: Request, token: Token, project_id: UUID
    ) -> list[dict[str, Any]]:
        return await list_datasets(request, token, project_id)

    @router.get("/datasets/{dataset_id}")
    async def dataset_get(
        request: Request, token: Token, dataset_id: UUID, project_id: UUID
    ) -> dict[str, Any]:
        return await dataset_detail(request, token, project_id, dataset_id)

    @router.post("/datasets/{dataset_id}/versions", status_code=201)
    async def dataset_version(
        request: Request,
        token: Token,
        dataset_id: UUID,
        data: DatasetVersionCreate,
    ) -> dict[str, Any]:
        return await new_version(request, token, data.project_id, dataset_id, data)

    @router.post("/dataset-versions/{version_id}/publish")
    async def dataset_version_publish(
        request: Request, token: Token, version_id: UUID, project_id: UUID
    ) -> dict[str, Any]:
        return await publish_version(request, token, project_id, version_id)

    @router.post("/dataset-versions/{version_id}/samples", status_code=201)
    async def samples_add(
        request: Request, token: Token, version_id: UUID, data: SamplesCreate
    ) -> dict[str, Any]:
        return await add_samples(request, token, data.project_id, version_id, data)

    @router.get("/dataset-versions/{version_id}/samples")
    async def samples_list(
        request: Request,
        token: Token,
        version_id: UUID,
        project_id: UUID,
        limit: int = 50,
        offset: int = 0,
    ) -> dict[str, Any]:
        return await list_samples(request, token, project_id, version_id, limit, offset)

    @router.get("/datasets/{dataset_id}/suggest-samples")
    async def samples_suggest(
        request: Request,
        token: Token,
        dataset_id: UUID,
        project_id: UUID,
        capability_id: UUID,
    ) -> list[dict[str, Any]]:
        return await suggest_samples(request, token, project_id, capability_id)

    # ---- Evaluators ----
    @router.post("/evaluators", status_code=201)
    async def evaluator_create(
        request: Request, token: Token, data: EvaluatorCreate
    ) -> dict[str, Any]:
        return await create_evaluator(request, token, data)

    @router.get("/evaluators")
    async def evaluator_list(
        request: Request, token: Token, project_id: UUID
    ) -> list[dict[str, Any]]:
        return await list_evaluators(request, token, project_id)

    # ---- Experiments ----
    @router.post("/experiments", status_code=202)
    async def experiment_create(
        request: Request, token: Token, data: ExperimentCreate
    ) -> dict[str, Any]:
        return await create_experiment(request, token, data)

    @router.get("/experiments")
    async def experiment_list(
        request: Request, token: Token, project_id: UUID, limit: int = 20, offset: int = 0
    ) -> dict[str, Any]:
        return await list_experiments(request, token, project_id, limit, offset)

    @router.get("/experiments/{experiment_id}")
    async def experiment_get(
        request: Request, token: Token, experiment_id: UUID, project_id: UUID
    ) -> dict[str, Any]:
        return await experiment_detail(request, token, project_id, experiment_id)

    @router.get("/experiments/{experiment_id}/results")
    async def experiment_results(
        request: Request,
        token: Token,
        experiment_id: UUID,
        project_id: UUID,
        limit: int = 50,
        offset: int = 0,
    ) -> dict[str, Any]:
        return await list_results(request, token, project_id, experiment_id, limit, offset)

    @router.post("/experiments/{experiment_id}/cancel")
    async def experiment_cancel(
        request: Request, token: Token, experiment_id: UUID, project_id: UUID
    ) -> dict[str, Any]:
        return await cancel_experiment(request, token, project_id, experiment_id)

    @router.get("/experiments/{candidate_id}/compare/{baseline_id}")
    async def experiment_compare(
        request: Request,
        token: Token,
        candidate_id: UUID,
        baseline_id: UUID,
        project_id: UUID,
    ) -> dict[str, Any]:
        return await compare(request, token, project_id, baseline_id, candidate_id)

    # ---- Quality gate ----
    @router.put("/quality-policies")
    async def policy_upsert(request: Request, token: Token, data: PolicyUpsert) -> dict[str, Any]:
        return await upsert_policy(request, token, data)

    @router.get("/quality-policies")
    async def policy_get(
        request: Request, token: Token, project_id: UUID, capability_id: UUID
    ) -> dict[str, Any]:
        policy = await get_policy(request, token, project_id, capability_id)
        if policy is None:
            raise HTTPException(404)
        return policy

    @router.post("/quality-checks")
    async def quality_check(
        request: Request, token: Token, data: QualityCheckRequest
    ) -> dict[str, Any]:
        return await run_quality_check(request, token, data)

    # ---- Human review ----
    @router.post("/results/{result_id}/review")
    async def human_review(
        request: Request, token: Token, result_id: UUID, data: HumanReviewRequest
    ) -> dict[str, Any]:
        return await review_human(request, token, result_id, data)

    # ---- Observability ----
    @router.get("/stats")
    async def run_stats(
        request: Request, token: Token, project_id: UUID, window: str = "7d"
    ) -> dict[str, Any]:
        return await stats(request, token, project_id, window)

    return router
