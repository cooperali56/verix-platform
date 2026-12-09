"""AI Builder 受控工具：把既有领域服务封装为可被系统 Agent 调用的 Tool。

约束：
- 不直接操作数据库，全部经 AssetService / CapabilityService / ResourceService / RunService。
- 身份、项目、权限来自可信上下文（BuilderContext），不采信模型输入。
- 每次写入记录真实资产 ID 与版本，模型文本不构成"已创建"的证据。
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any, cast
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from .application import AssetService, CapabilityService, ResourceService
from .contracts import (
    AssetMissing,
    CapabilityMissing,
    InvalidConfiguration,
    NotPublished,
    ScriptExecutionDenied,
)
from .domain import validate_asset_config
from .models import (
    AiAsset,
    AiBuilderWorkspaceAsset,
    AssetType,
    ExecutionType,
)
from .runtime import TERMINAL_STATUSES, append_event

MAX_DRAFT_WRITES = 40
MAX_DEBUG_RUNS = 3


@dataclass(slots=True)
class BuilderContext:
    """一次 Builder Run 的可信执行上下文。"""

    sessions: async_sessionmaker[AsyncSession]
    workspace_id: UUID
    project_id: UUID
    actor_id: UUID
    builder_run_id: UUID
    debug_run_ids: list[str] = field(default_factory=list[str])
    draft_writes: int = 0
    debug_runs: int = 0
    touched_assets: set[str] = field(default_factory=set[str])

    def guard_write(self) -> None:
        if self.draft_writes >= MAX_DRAFT_WRITES:
            raise InvalidConfiguration("草稿写入次数已达上限")
        self.draft_writes += 1

    def guard_debug(self) -> None:
        if self.debug_runs >= MAX_DEBUG_RUNS:
            raise InvalidConfiguration("调试执行次数已达上限（自动修正次数有限）")
        self.debug_runs += 1


def _json(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, default=str)


async def _invalidate_plans(db: AsyncSession, workspace_id: UUID) -> None:
    """草稿/依赖变化后使既有发布计划失效，避免用户执行过期计划。"""
    from .models import AiBuilderPlan

    rows = await db.scalars(
        select(AiBuilderPlan).where(
            AiBuilderPlan.workspace_id == workspace_id,
            AiBuilderPlan.status == "ready",
        )
    )
    for row in rows:
        row.status = "stale"
    await db.flush()


async def _add_workspace_asset(ctx: BuilderContext, db: AsyncSession, asset_id: UUID) -> None:
    existing = await db.scalar(
        select(AiBuilderWorkspaceAsset.id).where(
            AiBuilderWorkspaceAsset.workspace_id == ctx.workspace_id,
            AiBuilderWorkspaceAsset.asset_id == asset_id,
        )
    )
    if existing is None:
        db.add(AiBuilderWorkspaceAsset(workspace_id=ctx.workspace_id, asset_id=asset_id))
    ctx.touched_assets.add(str(asset_id))


# ---------------------------------------------------------------------------
# 查询
# ---------------------------------------------------------------------------


async def search_assets(ctx: BuilderContext, query: str = "", asset_type: str = "") -> str:
    """按名称/描述/类型搜索当前项目的授权资产，返回可复用候选。"""
    assets = AssetService(ctx.sessions)
    async with ctx.sessions() as db:
        rows = await assets.list(db, ctx.project_id, asset_type or None)
        needle = (query or "").strip().lower()
        hits = [
            {
                "asset_id": str(row.id),
                "business_number": row.business_number,
                "type": row.type,
                "name": row.name,
                "description": row.description,
                "status": row.status,
            }
            for row in rows
            if not needle
            or needle in row.name.lower()
            or needle in (row.description or "").lower()
            or needle in row.type
        ]
    return _json({"matched": len(hits), "assets": hits[:20]})


async def get_asset(ctx: BuilderContext, asset_id: str) -> str:
    """读取资产当前配置与版本列表（只读）。"""
    try:
        asset_uuid = UUID(asset_id)
    except ValueError:
        return _json({"error": "invalid_asset_id"})
    assets = AssetService(ctx.sessions)
    async with ctx.sessions() as db:
        try:
            asset = await assets.get(db, ctx.project_id, asset_uuid)
        except AssetMissing:
            return _json({"error": "asset_not_found"})
        versions = await assets.versions(db, asset.id)
    return _json(
        {
            "asset_id": str(asset.id),
            "type": asset.type,
            "name": asset.name,
            "description": asset.description,
            "status": asset.status,
            "config": asset.config,
            "versions": [
                {"version": v.version, "stage": v.stage, "notes": v.notes} for v in versions[:10]
            ],
        }
    )


async def list_resources(ctx: BuilderContext, resource_type: str = "") -> str:
    """列出当前项目已授权的资源（仅元数据，绝不返回凭据原文）。"""
    resources = ResourceService(ctx.sessions)
    async with ctx.sessions() as db:
        rows = await resources.list(db, ctx.project_id, resource_type or None)
    return _json(
        {
            "resources": [
                {
                    "resource_id": str(row.id),
                    "type": row.type,
                    "name": row.name,
                    "enabled": row.enabled,
                    "model": (row.config or {}).get("model"),
                    "base_url": (row.config or {}).get("base_url"),
                }
                for row in rows
            ]
        }
    )


async def get_dependencies(ctx: BuilderContext, asset_id: str) -> str:
    """查询资产正向依赖与其被引用情况（反向引用来自已发布快照）。"""
    from .models import AiCapabilityVersion

    try:
        asset_uuid = UUID(asset_id)
    except ValueError:
        return _json({"error": "invalid_asset_id"})
    async with ctx.sessions() as db:
        asset = await db.scalar(
            select(AiAsset).where(AiAsset.id == asset_uuid, AiAsset.project_id == ctx.project_id)
        )
        if asset is None:
            return _json({"error": "asset_not_found"})
        config = asset.config or {}
        forward: list[dict[str, Any]] = []
        for key in ("skills", "tools"):
            refs: Any = config.get(key) or []
            for ref in cast(list[Any], refs) if isinstance(refs, list) else []:
                if isinstance(ref, dict):
                    ref_map = cast(dict[str, Any], ref)
                    if ref_map.get("asset_id"):
                        forward.append({"kind": key, "asset_id": str(ref_map["asset_id"])})
        dependents: list[dict[str, Any]] = []
        for version in await db.scalars(
            select(AiCapabilityVersion).where(AiCapabilityVersion.stage == "published")
        ):
            deps: Any = version.dependencies or {}
            for kind in ("skills", "tools"):
                entries: Any = (
                    cast(dict[str, Any], deps).get(kind) if isinstance(deps, dict) else []
                )
                for ref in cast(list[Any], entries) if isinstance(entries, list) else []:
                    ref_map = cast(dict[str, Any], ref) if isinstance(ref, dict) else {}
                    if str(ref_map.get("asset_id")) == str(asset_uuid):
                        dependents.append(
                            {
                                "capability_id": str(version.capability_id),
                                "version": version.version,
                                "kind": kind,
                            }
                        )
    return _json(
        {
            "asset_id": str(asset_uuid),
            "forward": forward,
            "dependents": dependents,
            "note": "对话引用不等于正式依赖；正式依赖仅在 Capability 发布快照中锁定",
        }
    )


async def list_workspace_assets(ctx: BuilderContext) -> str:
    """列出当前工作空间的工作资产集合。"""
    async with ctx.sessions() as db:
        rows = await db.execute(
            select(AiAsset.id, AiAsset.type, AiAsset.name, AiAsset.status)
            .join(AiBuilderWorkspaceAsset, AiBuilderWorkspaceAsset.asset_id == AiAsset.id)
            .where(AiBuilderWorkspaceAsset.workspace_id == ctx.workspace_id)
        )
        items = [
            {
                "asset_id": str(asset_id),
                "type": type_,
                "name": name,
                "status": status,
            }
            for asset_id, type_, name, status in rows
        ]
    return _json({"assets": items})


# ---------------------------------------------------------------------------
# 构建
# ---------------------------------------------------------------------------


async def create_asset_draft(
    ctx: BuilderContext,
    asset_type: str,
    name: str,
    config_json: str,
    description: str = "",
) -> str:
    """创建资产草稿（仅草稿，不发布）。返回真实资产 ID 与版本。"""
    ctx.guard_write()
    try:
        config = json.loads(config_json or "{}")
    except json.JSONDecodeError:
        return _json({"error": "invalid_config_json"})
    if not isinstance(config, dict):
        return _json({"error": "config_must_be_object"})
    if asset_type not in {t.value for t in AssetType}:
        return _json({"error": "unsupported_asset_type", "allowed": [t.value for t in AssetType]})
    config_map = cast(dict[str, Any], config)
    assets = AssetService(ctx.sessions)
    async with ctx.sessions.begin() as db:
        try:
            asset = await assets.create(
                db, ctx.project_id, ctx.actor_id, asset_type, name, description or None, config_map
            )
        except (InvalidConfiguration, ScriptExecutionDenied) as exc:
            return _json({"error": "invalid_config", "detail": str(exc)})
        except Exception as exc:  # noqa: BLE001  # 唯一约束等
            return _json({"error": "create_failed", "detail": type(exc).__name__})
        await _add_workspace_asset(ctx, db, asset.id)
        await _invalidate_plans(db, ctx.workspace_id)
        await append_event(
            db,
            ctx.workspace_id,
            "asset.created",
            {"asset_id": str(asset.id), "type": asset.type, "name": asset.name},
            builder_run_id=ctx.builder_run_id,
        )
    return _json(
        {
            "asset_id": str(asset.id),
            "business_number": asset.business_number,
            "type": asset.type,
            "name": asset.name,
            "version": 1,
            "stage": "draft",
        }
    )


async def update_asset_draft(
    ctx: BuilderContext,
    asset_id: str,
    config_json: str,
    notes: str = "",
    expected_version: int = 0,
) -> str:
    """修改资产草稿；乐观并发：expected_version 与当前版本不符则拒绝。"""
    ctx.guard_write()
    try:
        asset_uuid = UUID(asset_id)
    except ValueError:
        return _json({"error": "invalid_asset_id"})
    try:
        config = json.loads(config_json or "{}")
    except json.JSONDecodeError:
        return _json({"error": "invalid_config_json"})
    if not isinstance(config, dict):
        return _json({"error": "config_must_be_object"})
    assets = AssetService(ctx.sessions)
    async with ctx.sessions.begin() as db:
        try:
            current = await assets.versions(db, asset_uuid)
        except AssetMissing:
            return _json({"error": "asset_not_found"})
        latest = current[0].version if current else 0
        if expected_version and expected_version != latest:
            return _json(
                {
                    "error": "version_conflict",
                    "expected": expected_version,
                    "actual": latest,
                    "hint": "重新读取资产后再修改",
                }
            )
        try:
            version = await assets.save_draft(
                db, ctx.project_id, asset_uuid, cast(dict[str, Any], config), notes or None
            )
        except (AssetMissing, InvalidConfiguration, ScriptExecutionDenied) as exc:
            return _json({"error": "invalid_config", "detail": str(exc)})
        await _add_workspace_asset(ctx, db, asset_uuid)
        await _invalidate_plans(db, ctx.workspace_id)
        await append_event(
            db,
            ctx.workspace_id,
            "asset.updated",
            {"asset_id": str(asset_uuid), "version": version.version, "stage": "draft"},
            builder_run_id=ctx.builder_run_id,
        )
    return _json(
        {
            "asset_id": str(asset_uuid),
            "version": version.version,
            "stage": "draft",
            "previous_version": latest,
        }
    )


async def clone_asset(ctx: BuilderContext, asset_id: str, name: str, description: str = "") -> str:
    """基于已有资产配置创建新草稿（复制，不修改原资产）。"""
    ctx.guard_write()
    try:
        asset_uuid = UUID(asset_id)
    except ValueError:
        return _json({"error": "invalid_asset_id"})
    assets = AssetService(ctx.sessions)
    async with ctx.sessions.begin() as db:
        try:
            source = await assets.get(db, ctx.project_id, asset_uuid)
        except AssetMissing:
            return _json({"error": "asset_not_found"})
        try:
            created = await assets.create(
                db,
                ctx.project_id,
                ctx.actor_id,
                source.type,
                name,
                description or None,
                source.config,
            )
        except (InvalidConfiguration, ScriptExecutionDenied) as exc:
            return _json({"error": "invalid_config", "detail": str(exc)})
        except Exception as exc:  # noqa: BLE001
            return _json({"error": "create_failed", "detail": type(exc).__name__})
        await _add_workspace_asset(ctx, db, created.id)
        await _invalidate_plans(db, ctx.workspace_id)
        await append_event(
            db,
            ctx.workspace_id,
            "asset.cloned",
            {"source_asset_id": str(asset_uuid), "asset_id": str(created.id)},
            builder_run_id=ctx.builder_run_id,
        )
    return _json(
        {
            "asset_id": str(created.id),
            "business_number": created.business_number,
            "type": created.type,
            "version": 1,
            "cloned_from": str(asset_uuid),
        }
    )


async def edit_skill_file(ctx: BuilderContext, asset_id: str, path: str, content: str) -> str:
    """编辑 Skill 草稿中的 references/scripts 文件（仅草稿，路径安全校验）。"""
    ctx.guard_write()
    from .domain import safe_skill_path

    try:
        asset_uuid = UUID(asset_id)
        safe_skill_path(path)
    except (ValueError, InvalidConfiguration):
        return _json({"error": "invalid_skill_path"})
    assets = AssetService(ctx.sessions)
    async with ctx.sessions.begin() as db:
        try:
            asset = await assets.get(db, ctx.project_id, asset_uuid)
        except AssetMissing:
            return _json({"error": "asset_not_found"})
        if asset.type != AssetType.SKILL:
            return _json({"error": "not_a_skill"})
        config = dict(asset.config or {})
        references = dict(config.get("references") or {})
        references[path] = content
        config["references"] = references
        try:
            version = await assets.save_draft(
                db, ctx.project_id, asset_uuid, config, f"edit {path}"
            )
        except (InvalidConfiguration, ScriptExecutionDenied) as exc:
            return _json({"error": "invalid_config", "detail": str(exc)})
        await _invalidate_plans(db, ctx.workspace_id)
        await append_event(
            db,
            ctx.workspace_id,
            "asset.updated",
            {"asset_id": str(asset_uuid), "file": path, "version": version.version},
            builder_run_id=ctx.builder_run_id,
        )
    return _json({"asset_id": str(asset_uuid), "file": path, "version": version.version})


async def create_capability_draft(
    ctx: BuilderContext,
    name: str,
    execution_type: str,
    asset_id: str,
    input_schema_json: str = "{}",
    output_schema_json: str = "{}",
    description: str = "",
) -> str:
    """创建 Capability 契约草稿（不发布）。"""
    ctx.guard_write()
    if execution_type not in {t.value for t in ExecutionType}:
        return _json({"error": "unsupported_execution_type"})
    try:
        executor = UUID(asset_id) if asset_id else None
        input_schema = json.loads(input_schema_json or "{}")
        output_schema = json.loads(output_schema_json or "{}")
    except (ValueError, json.JSONDecodeError):
        return _json({"error": "invalid_argument"})
    capabilities = CapabilityService(ctx.sessions)
    async with ctx.sessions.begin() as db:
        try:
            cap = await capabilities.create(
                db,
                ctx.project_id,
                ctx.actor_id,
                name,
                description or None,
                execution_type,
                cast(dict[str, Any], input_schema) if isinstance(input_schema, dict) else {},
                cast(dict[str, Any], output_schema) if isinstance(output_schema, dict) else {},
                executor,
            )
        except (InvalidConfiguration, CapabilityMissing) as exc:
            return _json({"error": "invalid_capability", "detail": str(exc)})
        except Exception as exc:  # noqa: BLE001
            return _json({"error": "create_failed", "detail": type(exc).__name__})
    return _json(
        {
            "capability_id": str(cap.id),
            "business_number": cap.business_number,
            "name": cap.name,
            "execution_type": cap.execution_type,
            "stage": "draft",
        }
    )


# ---------------------------------------------------------------------------
# 验证 / 调试
# ---------------------------------------------------------------------------


async def validate_asset(ctx: BuilderContext, asset_id: str) -> str:
    """校验草稿配置、执行实现与依赖发布状态。"""
    try:
        asset_uuid = UUID(asset_id)
    except ValueError:
        return _json({"error": "invalid_asset_id"})
    assets = AssetService(ctx.sessions)
    checks: list[dict[str, Any]] = []
    async with ctx.sessions() as db:
        try:
            asset = await assets.get(db, ctx.project_id, asset_uuid)
        except AssetMissing:
            return _json({"error": "asset_not_found"})
        try:
            validate_asset_config(asset.type, dict(asset.config or {}))
            checks.append({"check": "config", "ok": True})
        except (InvalidConfiguration, ScriptExecutionDenied) as exc:
            checks.append({"check": "config", "ok": False, "detail": str(exc)})

        for kind in ("skills", "tools"):
            raw_refs: Any = (asset.config or {}).get(kind) or []
            for ref in cast(list[Any], raw_refs) if isinstance(raw_refs, list) else []:
                ref_map = cast(dict[str, Any], ref) if isinstance(ref, dict) else {}
                if not ref_map.get("asset_id"):
                    continue
                try:
                    dep = await assets.get(db, ctx.project_id, UUID(str(ref_map["asset_id"])))
                except (AssetMissing, ValueError):
                    checks.append(
                        {
                            "check": f"dependency:{kind}",
                            "ok": False,
                            "asset_id": ref_map.get("asset_id"),
                        }
                    )
                    continue
                try:
                    published = await assets.published_version(db, dep.id)
                    checks.append(
                        {"check": f"dependency:{kind}", "ok": True, "version": published.version}
                    )
                except NotPublished:
                    checks.append(
                        {
                            "check": f"dependency:{kind}",
                            "ok": False,
                            "detail": "依赖尚未发布",
                            "asset_id": str(dep.id),
                        }
                    )
    ok = all(item["ok"] for item in checks)
    return _json({"asset_id": str(asset_uuid), "ok": ok, "checks": checks})


async def debug_run(
    ctx: BuilderContext,
    capability_id: str,
    input_json: str = "{}",
) -> str:
    """对已发布 Capability 的草稿/正式版本执行一次真实调试（内联执行，避免 Worker 死锁）。

    说明：调试运行不另起 TaskRun，避免单 Worker 等待自身子任务而死锁；
    仍创建独立 ai_runs 记录与生命周期事件，具备独立标识与状态。
    """
    ctx.guard_debug()
    from .contracts import ExecutionRequest
    from .models import AiCapability, AiCapabilityVersion, AiRun, RunStatus
    from .providers import PROVIDERS
    from .runtime import resolve_execution

    try:
        cap_uuid = UUID(capability_id)
        payload = json.loads(input_json or "{}")
    except (ValueError, json.JSONDecodeError):
        return _json({"error": "invalid_argument"})
    if not isinstance(payload, dict):
        return _json({"error": "input_must_be_object"})

    async with ctx.sessions() as db:
        cap = await db.scalar(
            select(AiCapability).where(
                AiCapability.id == cap_uuid, AiCapability.project_id == ctx.project_id
            )
        )
        if cap is None:
            return _json({"error": "capability_not_found"})
        cap_version = await db.scalar(
            select(AiCapabilityVersion)
            .where(
                AiCapabilityVersion.capability_id == cap_uuid,
                AiCapabilityVersion.stage == "published",
            )
            .order_by(AiCapabilityVersion.version.desc())
            .limit(1)
        )
        if cap_version is None:
            return _json(
                {"error": "not_published", "detail": "调试需要先发布 Capability 以形成执行快照"}
            )
        run = AiRun(
            project_id=ctx.project_id,
            actor_id=ctx.actor_id,
            capability_id=cap_uuid,
            capability_version=cap_version.version,
            provider="agno",
            input=payload,
            status=RunStatus.RUNNING,
        )
        db.add(run)
        await db.flush()
        await db.refresh(run)
        run_id = run.id
        await db.commit()

    async with ctx.sessions() as db:
        run_row = await db.get(AiRun, run_id)
        assert run_row is not None
        resolved = await resolve_execution(db, run_row)
        request = ExecutionRequest(
            resolved=resolved,
            input=cast(dict[str, Any], payload),
            project_id=ctx.project_id,
            actor_id=ctx.actor_id,
        )
        provider = PROVIDERS["agno"]
        try:
            result = await provider.execute(request)
        except Exception as exc:  # noqa: BLE001
            async with ctx.sessions.begin() as tdb:
                row = await tdb.get(AiRun, run_id)
                assert row is not None
                row.status = RunStatus.FAILED
                row.error_code = "execution_failed"
                row.error_message = type(exc).__name__
                await tdb.flush()
            return _json({"run_id": str(run_id), "status": "failed", "error": "execution_failed"})

    async with ctx.sessions.begin() as tdb:
        row = await tdb.get(AiRun, run_id)
        assert row is not None
        if result.succeeded:
            row.status = RunStatus.SUCCEEDED
            row.output = result.output
        else:
            row.status = RunStatus.FAILED
            row.error_code = result.error_code
            row.error_message = result.error_message
        row.usage = result.usage
        row.trace_id = result.trace_id
        await tdb.flush()
        ctx.debug_run_ids.append(str(run_id))
        await append_event(
            tdb,
            ctx.workspace_id,
            "debug.linked",
            {"run_id": str(run_id), "status": row.status},
            builder_run_id=ctx.builder_run_id,
        )
    return _json(
        {
            "run_id": str(run_id),
            "business_number": row.business_number,
            "status": row.status,
            "output": row.output,
            "error_code": row.error_code,
            "error_message": row.error_message,
            "usage": row.usage,
        }
    )


async def get_run(ctx: BuilderContext, run_id: str) -> str:
    """查询资产运行（调试或正式）的真实状态与结果。"""
    from .models import AiRun

    try:
        run_uuid = UUID(run_id)
    except ValueError:
        return _json({"error": "invalid_run_id"})
    async with ctx.sessions() as db:
        row = await db.scalar(
            select(AiRun).where(AiRun.id == run_uuid, AiRun.project_id == ctx.project_id)
        )
        if row is None:
            return _json({"error": "run_not_found"})
    return _json(
        {
            "run_id": str(row.id),
            "business_number": row.business_number,
            "status": row.status,
            "output": row.output,
            "error_code": row.error_code,
            "error_message": row.error_message,
            "usage": row.usage,
            "terminal": row.status in TERMINAL_STATUSES,
        }
    )


# ---------------------------------------------------------------------------
# 发布准备
# ---------------------------------------------------------------------------


async def prepare_release(ctx: BuilderContext, capability_id: str) -> str:
    """生成发布计划：锁定草稿修订与传递依赖版本，供用户确认后自行发布。"""
    import hashlib

    from .models import AiBuilderPlan, AiCapability, AiCapabilityVersion

    try:
        cap_uuid = UUID(capability_id)
    except ValueError:
        return _json({"error": "invalid_capability_id"})
    capabilities = CapabilityService(ctx.sessions)
    assets = AssetService(ctx.sessions)
    async with ctx.sessions.begin() as db:
        cap = await db.scalar(
            select(AiCapability).where(
                AiCapability.id == cap_uuid, AiCapability.project_id == ctx.project_id
            )
        )
        if cap is None:
            return _json({"error": "capability_not_found"})
        checks: list[dict[str, Any]] = []
        required_actions: list[str] = []
        blocking = False
        if cap.asset_id is not None:
            try:
                published = await assets.published_version(db, cap.asset_id)
                checks.append(
                    {"check": "asset_published", "ok": True, "version": published.version}
                )
                dependencies = await capabilities.resolve_dependencies(
                    db, ctx.project_id, published.config_snapshot
                )
                for kind in ("skills", "tools"):
                    for ref in dependencies.get(kind) or []:
                        checks.append(
                            {
                                "check": f"dependency:{kind}",
                                "ok": True,
                                "asset_id": ref["asset_id"],
                                "version": ref["version"],
                            }
                        )
            except NotPublished:
                # 资产尚未发布：属于用户待办步骤，不视为计划失效
                checks.append(
                    {
                        "check": "asset_published",
                        "ok": False,
                        "detail": "资产尚未发布，需先发布资产版本",
                    }
                )
                required_actions.append(f"publish_asset:{cap.asset_id}")
                dependencies = {}
        else:
            dependencies = {}
        latest_versions = await db.scalars(
            select(AiCapabilityVersion.version)
            .where(AiCapabilityVersion.capability_id == cap_uuid)
            .order_by(AiCapabilityVersion.version.desc())
            .limit(1)
        )
        next_version = (latest_versions.first() or 0) + 1
        structural_ok = not blocking
        plan_body = {
            "capability_id": str(cap_uuid),
            "capability_name": cap.name,
            "execution_type": cap.execution_type,
            "next_version": next_version,
            "asset_id": str(cap.asset_id) if cap.asset_id else None,
            "dependencies": dependencies,
            "checks": checks,
            "required_actions": required_actions,
            "requires": ["ai:capability:publish"],
            "note": "发布计划不含授权；用户需通过正式发布接口执行",
        }
        fingerprint = hashlib.sha256(
            json.dumps(plan_body, sort_keys=True, default=str).encode()
        ).hexdigest()
        ok = structural_ok
        plan = AiBuilderPlan(
            workspace_id=ctx.workspace_id,
            project_id=ctx.project_id,
            capability_id=cap_uuid,
            builder_run_id=ctx.builder_run_id,
            status="ready" if ok else "stale",
            plan=plan_body,
            fingerprint=fingerprint,
        )
        db.add(plan)
        await db.flush()
        await db.refresh(plan)
        await append_event(
            db,
            ctx.workspace_id,
            "plan.ready",
            {"plan_id": str(plan.id), "ready": ok},
            builder_run_id=ctx.builder_run_id,
        )
        plan_id, plan_number = plan.id, plan.business_number
        ready = ok
    return _json(
        {
            "plan_id": str(plan_id),
            "business_number": plan_number,
            "ready": ready,
            "fingerprint": fingerprint,
            "plan": plan_body,
            "note": "Builder 不会自动发布；请调用 POST /ai/capabilities/{id}/publish",
        }
    )
