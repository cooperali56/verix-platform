"""AI Builder 系统 Agent：编排、系统指令、受控 Tool 注册与预算限制。

Builder 是 VERIX 内置的受控系统 Agent：
- 模型来自独立可配置的 Model Profile（项目资源 `builder-model` > 环境变量 > 平台模型）。
- 系统指令与 Tool 集合由平台代码控制，用户不可覆盖。
- 每次运行受 Tool 调用次数、草稿写入、调试次数与墙钟时间限制。
"""

from __future__ import annotations

import asyncio
import json
import os
import time
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from . import builder_tools as tools
from .builder_tools import BuilderContext
from .contracts import InvalidConfiguration
from .models import (
    AiBuilderMessage,
    AiBuilderRun,
    AiBuilderWorkspace,
    BuilderPlanStatus,
    BuilderRunStatus,
    BuilderWorkspaceStatus,
)

BUILDER_SYSTEM_INSTRUCTIONS = """你是 VERIX AI Hub 的构建助手（Builder），负责把用户的自然语言需求
转化为可复用、可验证、可发布的 AI 资产草稿。

工作原则：
1. 复用优先：创建新资产前，先调用 search_assets 搜索当前项目已有资产；能复用就复用。
2. 只做草稿：只能创建或修改草稿，绝不能声称已发布；发布由用户执行。
3. 真实证据：只有工具返回的 asset_id / version 才算创建成功，禁止编造 ID。
4. 配置必须符合平台约束：Agent 必须提供 instructions；HTTP Tool 必须提供 url 与 method；
   MCP Tool 只能引用已注册 server；脚本类 Tool 一律不可用。
5. 依赖引用使用 {"asset_id": "<uuid>"} 形式，不要臆造 ID。
6. 调试：先创建 Capability 并请用户/系统发布，才能执行 debug_run；
   调试失败时读取真实错误，最多修正 2 次，仍失败则如实报告。
7. 发布准备：调用 prepare_release 生成计划，向用户说明变更与依赖，不要自动发布。

输出要求：在完成一轮工作后，用简洁中文总结：
- 搜索与复用结果
- 实际创建/修改的资产（含 asset_id 与版本）
- 校验与调试结果（含真实 run_id 与状态）
- 发布计划（如有）
- 尚待用户确认的事项
不要输出内部推理过程。"""

MAX_TOOL_CALLS = 24
MAX_WALL_SECONDS = 240


def builder_model_config(project_config: dict[str, Any] | None = None) -> dict[str, Any]:
    """解析 Builder 自身模型配置（与被创建资产的模型解耦）。"""
    if project_config:
        model = project_config.get("model")
        base_url = project_config.get("base_url")
        if model and base_url:
            return {
                "model": str(model),
                "base_url": str(base_url),
                "api_key_env": str(project_config.get("api_key_env") or "LLM_API_KEY"),
            }
    model = os.environ.get("VERIX_BUILDER_MODEL") or os.environ.get("LLM_MODEL")
    base_url = os.environ.get("VERIX_BUILDER_BASE_URL") or os.environ.get("LLM_BASE_URL")
    key_env = os.environ.get("VERIX_BUILDER_API_KEY_ENV") or "LLM_API_KEY"
    if not model or not base_url:
        raise InvalidConfiguration(
            "未配置 Builder 模型（VERIX_BUILDER_MODEL / VERIX_BUILDER_BASE_URL）"
        )
    return {"model": model, "base_url": base_url, "api_key_env": key_env}


async def _project_builder_model(
    sessions: async_sessionmaker[AsyncSession], project_id: UUID
) -> dict[str, Any] | None:
    from .models import AiResource

    async with sessions() as db:
        resource = await db.scalar(
            select(AiResource).where(
                AiResource.project_id == project_id,
                AiResource.type == "model_provider",
                AiResource.name == "builder-model",
                AiResource.enabled.is_(True),
            )
        )
    return dict(resource.config or {}) if resource is not None else None


def _build_agno_tools(ctx: BuilderContext, loop: asyncio.AbstractEventLoop) -> list[Any]:
    """注册受控 Builder Tool。

    Agno 的同步 Agent 只接受同步工具，而领域服务是异步的。这里用
    `asyncio.run_coroutine_threadsafe` 把调用安全地投递回主事件循环并等待结果，
    既保持 Tool 同步语义，又不阻塞（Builder 在独立线程中运行）。
    """
    import agno.tools as agno_tools

    tool: Any = agno_tools.tool  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]

    def wrap(fn: Any, name: str, description: str) -> Any:
        def call(**kwargs: Any) -> str:
            future = asyncio.run_coroutine_threadsafe(fn(ctx, **kwargs), loop)
            return future.result(timeout=120)

        call.__name__ = name
        return tool(name=name, description=description)(call)

    return [
        wrap(
            tools.search_assets,
            "search_assets",
            "搜索当前项目已有资产。参数 query（关键词，可空）、asset_type"
            "（agent/skill/tool/workflow/prompt/knowledge_base，可空）。",
        ),
        wrap(tools.get_asset, "get_asset", "读取资产配置与版本列表。参数 asset_id。"),
        wrap(
            tools.list_resources,
            "list_resources",
            "列出当前项目可用资源（模型/连接），不含凭据。参数 resource_type（可空）。",
        ),
        wrap(
            tools.get_dependencies,
            "get_dependencies",
            "查询资产的正向依赖与反向引用。参数 asset_id。",
        ),
        wrap(
            tools.list_workspace_assets,
            "list_workspace_assets",
            "列出当前工作空间的工作资产集合。无参数。",
        ),
        wrap(
            tools.create_asset_draft,
            "create_asset_draft",
            "创建资产草稿。参数 asset_type、name、config_json（JSON 字符串）、description。",
        ),
        wrap(
            tools.update_asset_draft,
            "update_asset_draft",
            "修改资产草稿。参数 asset_id、config_json、notes、expected_version（乐观并发）。",
        ),
        wrap(
            tools.clone_asset,
            "clone_asset",
            "复制已有资产为新草稿。参数 asset_id、name、description。",
        ),
        wrap(
            tools.edit_skill_file,
            "edit_skill_file",
            "编辑 Skill 草稿的引用文件。参数 asset_id、path（文件名）、content。",
        ),
        wrap(
            tools.create_capability_draft,
            "create_capability_draft",
            "创建 Capability 草稿。参数 name、execution_type、asset_id、"
            "input_schema_json、output_schema_json、description。",
        ),
        wrap(tools.validate_asset, "validate_asset", "校验资产配置与依赖发布状态。参数 asset_id。"),
        wrap(
            tools.debug_run,
            "debug_run",
            "对已发布 Capability 执行真实调试（最多 3 次）。参数 capability_id、input_json。",
        ),
        wrap(tools.get_run, "get_run", "查询运行真实状态与结果。参数 run_id。"),
        wrap(
            tools.prepare_release,
            "prepare_release",
            "生成发布计划（不发布）。参数 capability_id。",
        ),
    ]


def _trace_id(run_id: UUID) -> str:
    return f"builder-{run_id}"


async def _record_message(
    sessions: async_sessionmaker[AsyncSession],
    workspace_id: UUID,
    role: str,
    content: str,
    builder_run_id: UUID | None,
    metadata: dict[str, Any] | None = None,
) -> None:
    async with sessions.begin() as db:
        db.add(
            AiBuilderMessage(
                workspace_id=workspace_id,
                role=role,
                content=content[:20000],
                builder_run_id=builder_run_id,
                metadata_=metadata or {},
            )
        )


async def execute_builder_run(
    sessions: async_sessionmaker[AsyncSession], builder_run_id: UUID
) -> None:
    """执行一次 Builder Run（Worker 内调用）。"""
    async with sessions() as db:
        run = await db.get(AiBuilderRun, builder_run_id)
        if run is None:
            return
        workspace = await db.get(AiBuilderWorkspace, run.workspace_id)
        if workspace is None or workspace.status != BuilderWorkspaceStatus.ACTIVE:
            async with sessions.begin() as tdb:
                row = await tdb.get(AiBuilderRun, builder_run_id)
                if row is not None:
                    row.status = BuilderRunStatus.FAILED
                    row.error_code = "workspace_unavailable"
                    await tdb.flush()
            return
        project_id, actor_id, request_text = run.project_id, run.actor_id, run.request
        workspace_id = run.workspace_id

    async with sessions.begin() as db:
        row = await db.get(AiBuilderRun, builder_run_id)
        if row is not None:
            row.status = BuilderRunStatus.RUNNING
            await db.flush()
    async with sessions.begin() as db:
        from .runtime import append_event

        await append_event(
            db,
            workspace_id,
            "run.started",
            {"builder_run_id": str(builder_run_id), "kind": "builder"},
            builder_run_id=builder_run_id,
        )

    ctx = BuilderContext(
        sessions=sessions,
        workspace_id=workspace_id,
        project_id=project_id,
        actor_id=actor_id,
        builder_run_id=builder_run_id,
    )

    summary = ""
    error_code: str | None = None
    error_message: str | None = None
    usage: dict[str, Any] = {}
    started = time.monotonic()
    try:
        project_cfg = await _project_builder_model(sessions, project_id)
        cfg = builder_model_config(project_cfg)
        api_key = os.environ.get(str(cfg["api_key_env"])) or os.environ.get("LLM_API_KEY")
        if not api_key:
            raise InvalidConfiguration("Builder 模型凭据不可用")

        import httpx
        from agno.agent import Agent
        from agno.models.openai import OpenAIChat

        agent = Agent(
            name="verix-ai-builder",
            model=OpenAIChat(
                id=str(cfg["model"]),
                base_url=str(cfg["base_url"]),
                api_key=api_key,
                http_client=httpx.Client(timeout=60, trust_env=False),
            ),
            instructions=BUILDER_SYSTEM_INSTRUCTIONS,
            tools=_build_agno_tools(ctx, asyncio.get_running_loop()),
            tool_call_limit=MAX_TOOL_CALLS,
            use_json_mode=False,
        )

        prompt = (
            f"工作空间：{workspace_id}\n项目：{project_id}\n"
            f"用户需求：{request_text}\n\n"
            "请按 Builder 工作原则执行，并在结束时给出结构化总结。"
        )
        run_call: Any = agent.run  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
        response: Any = await asyncio.wait_for(
            asyncio.to_thread(run_call, prompt), timeout=MAX_WALL_SECONDS
        )
        failure_status = str(getattr(response, "status", "") or "").rsplit(".", 1)[-1].lower()
        content = getattr(response, "content", None)
        summary = content if isinstance(content, str) else json.dumps(content, ensure_ascii=False)
        metrics = getattr(response, "metrics", None)
        usage = {
            "input_tokens": getattr(metrics, "input_tokens", None),
            "output_tokens": getattr(metrics, "output_tokens", None),
            "duration_ms": int((time.monotonic() - started) * 1000),
            "cost_known": False,
            "tool_writes": ctx.draft_writes,
            "debug_runs": ctx.debug_runs,
        }
        if failure_status in {"error", "failed", "cancelled", "timed_out"}:
            error_code = "builder_error"
            error_message = summary[:2000] or failure_status
    except TimeoutError:
        error_code = "builder_timeout"
        error_message = f"Builder 执行超过 {MAX_WALL_SECONDS}s"
    except InvalidConfiguration as exc:
        error_code = "builder_unavailable"
        error_message = str(exc)[:2000]
    except Exception as exc:  # noqa: BLE001
        error_code = "builder_failed"
        error_message = type(exc).__name__

    cancelled = False
    async with sessions.begin() as db:
        row = await db.get(AiBuilderRun, builder_run_id)
        if row is None:
            return
        if row.status == BuilderRunStatus.CANCEL_REQUESTED:
            cancelled = True
            row.status = BuilderRunStatus.CANCELLED
            row.error_code = "cancelled"
        elif error_code is not None:
            row.status = BuilderRunStatus.FAILED
            row.error_code = error_code
            row.error_message = error_message
        else:
            row.status = BuilderRunStatus.SUCCEEDED
        row.summary = summary[:8000] if summary else None
        row.output = {
            "touched_assets": sorted(ctx.touched_assets),
            "debug_run_ids": ctx.debug_run_ids,
            "draft_writes": ctx.draft_writes,
        }
        row.debug_run_ids = list(ctx.debug_run_ids)
        row.usage = usage
        row.trace_id = _trace_id(builder_run_id)
        from .runtime import append_event

        await append_event(
            db,
            workspace_id,
            "run.cancelled" if cancelled else ("run.failed" if error_code else "run.completed"),
            {"builder_run_id": str(builder_run_id), "error_code": row.error_code},
            builder_run_id=builder_run_id,
        )
        await db.flush()

    if summary:
        await _record_message(
            sessions,
            workspace_id,
            "assistant",
            summary,
            builder_run_id,
            metadata={
                "touched_assets": sorted(ctx.touched_assets),
                "debug_runs": ctx.debug_run_ids,
            },
        )


async def mark_plan_stale(sessions: async_sessionmaker[AsyncSession], workspace_id: UUID) -> None:
    """草稿或依赖发生变化后，使工作空间内既有发布计划失效。"""
    from .models import AiBuilderPlan

    async with sessions.begin() as db:
        rows = await db.scalars(
            select(AiBuilderPlan).where(
                AiBuilderPlan.workspace_id == workspace_id,
                AiBuilderPlan.status == BuilderPlanStatus.READY,
            )
        )
        for row in rows:
            row.status = BuilderPlanStatus.STALE
        await db.flush()
