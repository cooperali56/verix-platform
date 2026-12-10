"""AI Hub 用例：资产、Capability、资源、Run 的领域服务。"""

from __future__ import annotations

import os
import time
from typing import Any, cast
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from . import domain
from .contracts import (
    Asset,
    AssetMissing,
    AssetVersion,
    Capability,
    CapabilityMissing,
    CapabilityVersion,
    DependencyUnresolved,
    InvalidConfiguration,
    NotPublished,
    Resource,
    ResourceConflict,
    ResourceMissing,
    ResourceTestResult,
    Run,
    RunMissing,
)
from .models import (
    AiAsset,
    AiAssetVersion,
    AiCapability,
    AiCapabilityVersion,
    AiResource,
    AiRun,
    AiRunEvent,
    AiSceneBinding,
    AssetStatus,
    ResourceType,
    VersionStage,
)

_UNSET: Any = object()


def _to_asset(row: AiAsset) -> Asset:
    return Asset(
        id=row.id,
        business_number=row.business_number,
        project_id=row.project_id,
        owner_id=row.owner_id,
        type=row.type,
        name=row.name,
        description=row.description,
        tags=row.tags or {},
        status=row.status,
        enabled=row.enabled,
        config=row.config or {},
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _to_version(row: AiAssetVersion) -> AssetVersion:
    return AssetVersion(
        id=row.id,
        asset_id=row.asset_id,
        version=row.version,
        stage=row.stage,
        config_snapshot=row.config_snapshot or {},
        notes=row.notes,
        created_at=row.created_at,
    )


def _to_capability(row: AiCapability) -> Capability:
    return Capability(
        id=row.id,
        business_number=row.business_number,
        project_id=row.project_id,
        owner_id=row.owner_id,
        name=row.name,
        description=row.description,
        execution_type=row.execution_type,
        input_schema=row.input_schema or {},
        output_schema=row.output_schema or {},
        asset_id=row.asset_id,
        status=row.status,
        enabled=row.enabled,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _to_capability_version(row: AiCapabilityVersion) -> CapabilityVersion:
    return CapabilityVersion(
        id=row.id,
        capability_id=row.capability_id,
        version=row.version,
        stage=row.stage,
        execution_type=row.execution_type,
        asset_id=row.asset_id,
        asset_version=row.asset_version,
        model_resource_id=row.model_resource_id,
        dependencies=row.dependencies or {},
        input_schema=row.input_schema or {},
        output_schema=row.output_schema or {},
        created_at=row.created_at,
    )


def _to_resource(row: AiResource) -> Resource:
    return Resource(
        id=row.id,
        business_number=row.business_number,
        project_id=row.project_id,
        owner_id=row.owner_id,
        type=row.type,
        name=row.name,
        description=row.description,
        config=row.config or {},
        enabled=row.enabled,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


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


class AssetService:
    def __init__(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        self._sessions = sessions

    async def create(
        self,
        db: AsyncSession,
        project_id: UUID,
        owner_id: UUID,
        type_: str,
        name: str,
        description: str | None,
        config: dict[str, Any],
    ) -> Asset:
        config = domain.validate_asset_config(type_, config)
        existing = await db.scalar(
            select(AiAsset.id).where(
                AiAsset.project_id == project_id,
                AiAsset.type == type_,
                AiAsset.name == name,
            )
        )
        if existing is not None:
            raise ResourceConflict(f"同项目同类型资产已存在: {name}")
        asset = AiAsset(
            project_id=project_id,
            owner_id=owner_id,
            type=type_,
            name=name,
            description=description,
            config=config,
        )
        db.add(asset)
        await db.flush()
        db.add(
            AiAssetVersion(
                asset_id=asset.id, version=1, stage=VersionStage.DRAFT, config_snapshot=config
            )
        )
        await db.flush()
        return _to_asset(asset)

    async def get(self, db: AsyncSession, project_id: UUID, asset_id: UUID) -> Asset:
        row = await db.scalar(
            select(AiAsset).where(AiAsset.id == asset_id, AiAsset.project_id == project_id)
        )
        if row is None:
            raise AssetMissing
        return _to_asset(row)

    async def list(
        self,
        db: AsyncSession,
        project_id: UUID,
        type_: str | None = None,
        *,
        status: str | None = None,
        q: str | None = None,
        enabled: bool | None = None,
        limit: int | None = None,
        offset: int = 0,
    ) -> list[Asset]:
        query = select(AiAsset).where(AiAsset.project_id == project_id)
        if type_ is not None:
            query = query.where(AiAsset.type == type_)
        if status is not None:
            query = query.where(AiAsset.status == status)
        if enabled is not None:
            query = query.where(AiAsset.enabled == enabled)
        if q:
            pattern = f"%{q.strip()}%"
            query = query.where(
                or_(AiAsset.name.ilike(pattern), AiAsset.description.ilike(pattern))
            )
        query = query.order_by(AiAsset.updated_at.desc(), AiAsset.id.desc())
        if offset > 0:
            query = query.offset(offset)
        if limit is not None:
            query = query.limit(max(1, min(limit, 200)))
        rows = await db.scalars(query)
        return [_to_asset(row) for row in rows]

    async def update(
        self,
        db: AsyncSession,
        project_id: UUID,
        asset_id: UUID,
        *,
        name: Any = _UNSET,
        description: Any = _UNSET,
        tags: Any = _UNSET,
        enabled: Any = _UNSET,
        status: Any = _UNSET,
    ) -> Asset:
        asset = await db.scalar(
            select(AiAsset).where(AiAsset.id == asset_id, AiAsset.project_id == project_id)
        )
        if asset is None:
            raise AssetMissing
        if name is not _UNSET and name != asset.name:
            dup = await db.scalar(
                select(AiAsset.id).where(
                    AiAsset.project_id == project_id,
                    AiAsset.type == asset.type,
                    AiAsset.name == name,
                    AiAsset.id != asset_id,
                )
            )
            if dup is not None:
                raise ResourceConflict(f"同项目同类型资产已存在: {name}")
            asset.name = str(name)
        if description is not _UNSET:
            asset.description = description
        if tags is not _UNSET:
            asset.tags = dict(tags)
        if enabled is not _UNSET:
            asset.enabled = bool(enabled)
        if status is not _UNSET:
            asset.status = domain.validate_asset_status(str(status))
        await db.flush()
        await db.refresh(asset)
        return _to_asset(asset)

    async def delete(self, db: AsyncSession, project_id: UUID, asset_id: UUID) -> None:
        asset = await db.scalar(
            select(AiAsset).where(AiAsset.id == asset_id, AiAsset.project_id == project_id)
        )
        if asset is None:
            raise AssetMissing
        cap_ref = await db.scalar(
            select(AiCapability.id).where(AiCapability.asset_id == asset_id).limit(1)
        )
        if cap_ref is not None:
            raise ResourceConflict("资产已被 Capability 引用，无法删除")
        ver_ref = await db.scalar(
            select(AiCapabilityVersion.id).where(AiCapabilityVersion.asset_id == asset_id).limit(1)
        )
        if ver_ref is not None:
            raise ResourceConflict("资产已被已发布 Capability 快照引用，无法删除")
        await db.delete(asset)
        await db.flush()

    async def save_draft(
        self,
        db: AsyncSession,
        project_id: UUID,
        asset_id: UUID,
        config: dict[str, Any],
        notes: str | None,
    ) -> AssetVersion:
        asset = await db.scalar(
            select(AiAsset).where(AiAsset.id == asset_id, AiAsset.project_id == project_id)
        )
        if asset is None:
            raise AssetMissing
        config = domain.validate_asset_config(asset.type, config)
        version = await self._next_version(db, asset_id)
        row = AiAssetVersion(
            asset_id=asset_id,
            version=version,
            stage=VersionStage.DRAFT,
            config_snapshot=config,
            notes=notes,
        )
        db.add(row)
        asset.config = config
        asset.status = AssetStatus.DRAFT
        await db.flush()
        return _to_version(row)

    async def publish(
        self, db: AsyncSession, project_id: UUID, asset_id: UUID, notes: str | None
    ) -> AssetVersion:
        asset = await db.scalar(
            select(AiAsset).where(AiAsset.id == asset_id, AiAsset.project_id == project_id)
        )
        if asset is None:
            raise AssetMissing
        version = await self._next_version(db, asset_id)
        row = AiAssetVersion(
            asset_id=asset_id,
            version=version,
            stage=VersionStage.PUBLISHED,
            config_snapshot=asset.config or {},
            notes=notes,
        )
        db.add(row)
        asset.status = AssetStatus.PUBLISHED
        await db.flush()
        return _to_version(row)

    async def versions(
        self, db: AsyncSession, asset_id: UUID, *, project_id: UUID | None = None
    ) -> list[AssetVersion]:
        if project_id is not None:
            exists = await db.scalar(
                select(AiAsset.id).where(AiAsset.id == asset_id, AiAsset.project_id == project_id)
            )
            if exists is None:
                raise AssetMissing
        rows = await db.scalars(
            select(AiAssetVersion)
            .where(AiAssetVersion.asset_id == asset_id)
            .order_by(AiAssetVersion.version.desc())
        )
        return [_to_version(row) for row in rows]

    async def published_version(self, db: AsyncSession, asset_id: UUID) -> AssetVersion:
        row = await db.scalar(
            select(AiAssetVersion)
            .where(
                AiAssetVersion.asset_id == asset_id, AiAssetVersion.stage == VersionStage.PUBLISHED
            )
            .order_by(AiAssetVersion.version.desc())
            .limit(1)
        )
        if row is None:
            raise NotPublished(f"资产 {asset_id} 无已发布版本")
        return _to_version(row)

    async def version(self, db: AsyncSession, asset_id: UUID, version: int) -> AssetVersion:
        row = await db.scalar(
            select(AiAssetVersion).where(
                AiAssetVersion.asset_id == asset_id, AiAssetVersion.version == version
            )
        )
        if row is None:
            from .contracts import VersionMissing

            raise VersionMissing
        return _to_version(row)

    @staticmethod
    async def _next_version(db: AsyncSession, asset_id: UUID) -> int:
        current = await db.scalar(
            select(func.max(AiAssetVersion.version)).where(AiAssetVersion.asset_id == asset_id)
        )
        return (current or 0) + 1


class ResourceService:
    def __init__(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        self._sessions = sessions

    async def create(
        self,
        db: AsyncSession,
        project_id: UUID,
        owner_id: UUID,
        type_: str,
        name: str,
        description: str | None,
        config: dict[str, Any],
    ) -> Resource:
        type_ = domain.validate_resource_type(type_)
        self._validate_config(type_, config)
        existing = await db.scalar(
            select(AiResource.id).where(
                AiResource.project_id == project_id,
                AiResource.type == type_,
                AiResource.name == name,
            )
        )
        if existing is not None:
            raise ResourceConflict(f"同项目同类型资源已存在: {name}")
        row = AiResource(
            project_id=project_id,
            owner_id=owner_id,
            type=type_,
            name=name,
            description=description,
            config=config,
        )
        db.add(row)
        await db.flush()
        return _to_resource(row)

    async def get(self, db: AsyncSession, project_id: UUID, resource_id: UUID) -> Resource:
        row = await db.scalar(
            select(AiResource).where(
                AiResource.id == resource_id, AiResource.project_id == project_id
            )
        )
        if row is None:
            raise ResourceMissing
        return _to_resource(row)

    async def list(
        self,
        db: AsyncSession,
        project_id: UUID,
        type_: str | None = None,
        *,
        q: str | None = None,
        enabled: bool | None = None,
        limit: int | None = None,
        offset: int = 0,
    ) -> list[Resource]:
        query = select(AiResource).where(AiResource.project_id == project_id)
        if type_ is not None:
            query = query.where(AiResource.type == type_)
        if enabled is not None:
            query = query.where(AiResource.enabled == enabled)
        if q:
            pattern = f"%{q.strip()}%"
            query = query.where(
                or_(AiResource.name.ilike(pattern), AiResource.description.ilike(pattern))
            )
        query = query.order_by(AiResource.created_at.desc(), AiResource.id.desc())
        if offset > 0:
            query = query.offset(offset)
        if limit is not None:
            query = query.limit(max(1, min(limit, 200)))
        rows = await db.scalars(query)
        return [_to_resource(row) for row in rows]

    async def update(
        self,
        db: AsyncSession,
        project_id: UUID,
        resource_id: UUID,
        *,
        name: Any = _UNSET,
        description: Any = _UNSET,
        config: Any = _UNSET,
        enabled: Any = _UNSET,
    ) -> Resource:
        row = await db.scalar(
            select(AiResource).where(
                AiResource.id == resource_id, AiResource.project_id == project_id
            )
        )
        if row is None:
            raise ResourceMissing
        if name is not _UNSET and name != row.name:
            dup = await db.scalar(
                select(AiResource.id).where(
                    AiResource.project_id == project_id,
                    AiResource.type == row.type,
                    AiResource.name == name,
                    AiResource.id != resource_id,
                )
            )
            if dup is not None:
                raise ResourceConflict(f"同项目同类型资源已存在: {name}")
            row.name = str(name)
        if description is not _UNSET:
            row.description = description
        if config is not _UNSET:
            self._validate_config(row.type, config)
            row.config = config
        if enabled is not _UNSET:
            row.enabled = bool(enabled)
        await db.flush()
        await db.refresh(row)
        return _to_resource(row)

    async def delete(self, db: AsyncSession, project_id: UUID, resource_id: UUID) -> None:
        row = await db.scalar(
            select(AiResource).where(
                AiResource.id == resource_id, AiResource.project_id == project_id
            )
        )
        if row is None:
            raise ResourceMissing
        ver_ref = await db.scalar(
            select(AiCapabilityVersion.id)
            .where(AiCapabilityVersion.model_resource_id == resource_id)
            .limit(1)
        )
        if ver_ref is not None:
            raise ResourceConflict("资源已被已发布 Capability 快照引用，无法删除")
        await db.delete(row)
        await db.flush()

    async def test_connection(
        self, db: AsyncSession, project_id: UUID, resource_id: UUID
    ) -> ResourceTestResult:
        """执行轻量且脱敏的资源连通性探测，不返回任何密钥原文。"""
        import httpx

        from . import mcp_registry

        resource = await self.get(db, project_id, resource_id)
        config = resource.config
        started = time.monotonic()

        if resource.type == ResourceType.MCP_CONNECTION:
            try:
                server = mcp_registry.resolve(config)
            except InvalidConfiguration as exc:
                return ResourceTestResult(
                    ok=False,
                    status_code=None,
                    latency_ms=int((time.monotonic() - started) * 1000),
                    detail=str(exc),
                )
            return ResourceTestResult(
                ok=True,
                status_code=None,
                latency_ms=int((time.monotonic() - started) * 1000),
                detail=f"MCP 服务已注册（{server.transport}）",
            )

        if resource.type == ResourceType.MODEL_PROVIDER:
            base_url = str(config.get("base_url") or "")
            allow_private = bool(config.get("allow_private_network"))
            try:
                domain.validate_http_url(base_url, allow_private_network=allow_private)
            except InvalidConfiguration as exc:
                return ResourceTestResult(ok=False, status_code=None, latency_ms=0, detail=str(exc))
            env_name = str(config.get("api_key_env") or "")
            api_key = os.environ.get(env_name, "") if env_name else ""
            if not api_key:
                return ResourceTestResult(
                    ok=False,
                    status_code=None,
                    latency_ms=0,
                    detail=f"环境变量 {env_name or '(未配置)'} 未设置",
                )
            probe_url = f"{base_url.rstrip('/')}/models"
            try:
                async with httpx.AsyncClient(
                    timeout=10, trust_env=False, follow_redirects=False
                ) as client:
                    resp = await client.get(
                        probe_url, headers={"Authorization": f"Bearer {api_key}"}
                    )
                latency = int((time.monotonic() - started) * 1000)
                ok = 200 <= resp.status_code < 400
                return ResourceTestResult(
                    ok=ok,
                    status_code=resp.status_code,
                    latency_ms=latency,
                    detail="模型端点连通性正常" if ok else f"上游返回 HTTP {resp.status_code}",
                )
            except httpx.HTTPError as exc:
                return ResourceTestResult(
                    ok=False,
                    status_code=None,
                    latency_ms=int((time.monotonic() - started) * 1000),
                    detail=f"连接失败: {type(exc).__name__}",
                )

        if resource.type == ResourceType.HTTP_CONNECTION:
            base_url = str(config.get("base_url") or "")
            allow_private = bool(config.get("allow_private_network"))
            try:
                domain.validate_http_url(base_url, allow_private_network=allow_private)
            except InvalidConfiguration as exc:
                return ResourceTestResult(ok=False, status_code=None, latency_ms=0, detail=str(exc))
            try:
                async with httpx.AsyncClient(
                    timeout=10, trust_env=False, follow_redirects=False
                ) as client:
                    resp = await client.head(base_url)
                    if resp.status_code == 405:
                        resp = await client.get(base_url)
                latency = int((time.monotonic() - started) * 1000)
                ok = 200 <= resp.status_code < 400
                return ResourceTestResult(
                    ok=ok,
                    status_code=resp.status_code,
                    latency_ms=latency,
                    detail="HTTP 连接可达" if ok else f"目标返回 HTTP {resp.status_code}",
                )
            except httpx.HTTPError as exc:
                return ResourceTestResult(
                    ok=False,
                    status_code=None,
                    latency_ms=int((time.monotonic() - started) * 1000),
                    detail=f"连接失败: {type(exc).__name__}",
                )

        return ResourceTestResult(
            ok=False,
            status_code=None,
            latency_ms=0,
            detail="当前资源类型暂不支持连通性测试",
        )

    @staticmethod
    def _validate_config(type_: str, config: dict[str, Any]) -> None:
        from . import mcp_registry

        if type_ == ResourceType.MODEL_PROVIDER:
            if not config.get("model"):
                raise InvalidConfiguration("模型资源缺少 model")
            if not config.get("base_url"):
                raise InvalidConfiguration("模型资源缺少 base_url")
            if not config.get("api_key_env") and not config.get("api_key"):
                raise InvalidConfiguration("模型资源缺少凭据来源（api_key_env 或 api_key）")
            domain.validate_http_url(
                str(config["base_url"]),
                allow_private_network=bool(config.get("allow_private_network")),
            )
            return
        if type_ == ResourceType.HTTP_CONNECTION:
            if not config.get("base_url"):
                raise InvalidConfiguration("HTTP 连接缺少 base_url")
            domain.validate_http_url(
                str(config["base_url"]),
                allow_private_network=bool(config.get("allow_private_network")),
            )
            return
        if type_ == ResourceType.MCP_CONNECTION:
            # 只允许引用受控注册的 server；禁止提交任意 command/args
            mcp_registry.resolve(config)
            return


class CapabilityService:
    def __init__(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        self._sessions = sessions

    async def create(
        self,
        db: AsyncSession,
        project_id: UUID,
        owner_id: UUID,
        name: str,
        description: str | None,
        execution_type: str,
        input_schema: dict[str, Any],
        output_schema: dict[str, Any],
        asset_id: UUID | None,
    ) -> Capability:
        execution_type = domain.validate_execution_type(execution_type)
        existing = await db.scalar(
            select(AiCapability.id).where(
                AiCapability.project_id == project_id,
                AiCapability.name == name,
            )
        )
        if existing is not None:
            raise ResourceConflict(f"同项目 Capability 已存在: {name}")
        if asset_id is not None:
            owner_asset = await db.scalar(
                select(AiAsset.id).where(AiAsset.id == asset_id, AiAsset.project_id == project_id)
            )
            if owner_asset is None:
                raise InvalidConfiguration("引用的资产不存在或不属于当前项目")
        row = AiCapability(
            project_id=project_id,
            owner_id=owner_id,
            name=name,
            description=description,
            execution_type=execution_type,
            input_schema=input_schema,
            output_schema=output_schema,
            asset_id=asset_id,
        )
        db.add(row)
        await db.flush()
        return _to_capability(row)

    async def get(self, db: AsyncSession, project_id: UUID, capability_id: UUID) -> Capability:
        row = await db.scalar(
            select(AiCapability).where(
                AiCapability.id == capability_id, AiCapability.project_id == project_id
            )
        )
        if row is None:
            raise CapabilityMissing
        return _to_capability(row)

    async def list(
        self,
        db: AsyncSession,
        project_id: UUID,
        *,
        execution_type: str | None = None,
        status: str | None = None,
        q: str | None = None,
        enabled: bool | None = None,
        limit: int | None = None,
        offset: int = 0,
    ) -> list[Capability]:
        query = select(AiCapability).where(AiCapability.project_id == project_id)
        if execution_type is not None:
            query = query.where(AiCapability.execution_type == execution_type)
        if status is not None:
            query = query.where(AiCapability.status == status)
        if enabled is not None:
            query = query.where(AiCapability.enabled == enabled)
        if q:
            pattern = f"%{q.strip()}%"
            query = query.where(
                or_(AiCapability.name.ilike(pattern), AiCapability.description.ilike(pattern))
            )
        query = query.order_by(AiCapability.updated_at.desc(), AiCapability.id.desc())
        if offset > 0:
            query = query.offset(offset)
        if limit is not None:
            query = query.limit(max(1, min(limit, 200)))
        rows = await db.scalars(query)
        return [_to_capability(row) for row in rows]

    async def versions(
        self, db: AsyncSession, project_id: UUID, capability_id: UUID
    ) -> list[CapabilityVersion]:
        exists = await db.scalar(
            select(AiCapability.id).where(
                AiCapability.id == capability_id, AiCapability.project_id == project_id
            )
        )
        if exists is None:
            raise CapabilityMissing
        rows = await db.scalars(
            select(AiCapabilityVersion)
            .where(AiCapabilityVersion.capability_id == capability_id)
            .order_by(AiCapabilityVersion.version.desc())
        )
        return [_to_capability_version(row) for row in rows]

    async def update(
        self,
        db: AsyncSession,
        project_id: UUID,
        capability_id: UUID,
        *,
        name: Any = _UNSET,
        description: Any = _UNSET,
        input_schema: Any = _UNSET,
        output_schema: Any = _UNSET,
        asset_id: Any = _UNSET,
        enabled: Any = _UNSET,
        status: Any = _UNSET,
    ) -> Capability:
        row = await db.scalar(
            select(AiCapability).where(
                AiCapability.id == capability_id, AiCapability.project_id == project_id
            )
        )
        if row is None:
            raise CapabilityMissing
        if name is not _UNSET and name != row.name:
            dup = await db.scalar(
                select(AiCapability.id).where(
                    AiCapability.project_id == project_id,
                    AiCapability.name == name,
                    AiCapability.id != capability_id,
                )
            )
            if dup is not None:
                raise ResourceConflict(f"同项目 Capability 已存在: {name}")
            row.name = str(name)
        if description is not _UNSET:
            row.description = description
        if input_schema is not _UNSET:
            row.input_schema = dict(input_schema)
        if output_schema is not _UNSET:
            row.output_schema = dict(output_schema)
        if asset_id is not _UNSET:
            if asset_id is not None:
                owner_asset = await db.scalar(
                    select(AiAsset.id).where(
                        AiAsset.id == asset_id, AiAsset.project_id == project_id
                    )
                )
                if owner_asset is None:
                    raise InvalidConfiguration("引用的资产不存在或不属于当前项目")
            row.asset_id = asset_id
        if enabled is not _UNSET:
            row.enabled = bool(enabled)
        if status is not _UNSET:
            row.status = domain.validate_asset_status(str(status))
        await db.flush()
        await db.refresh(row)
        return _to_capability(row)

    async def delete(self, db: AsyncSession, project_id: UUID, capability_id: UUID) -> None:
        row = await db.scalar(
            select(AiCapability).where(
                AiCapability.id == capability_id, AiCapability.project_id == project_id
            )
        )
        if row is None:
            raise CapabilityMissing
        run_ref = await db.scalar(
            select(AiRun.id).where(AiRun.capability_id == capability_id).limit(1)
        )
        if run_ref is not None:
            raise ResourceConflict("Capability 已有运行记录，无法删除")
        binding_ref = await db.scalar(
            select(AiSceneBinding.id).where(AiSceneBinding.capability_id == capability_id).limit(1)
        )
        if binding_ref is not None:
            raise ResourceConflict("Capability 已被业务场景绑定，无法删除")
        await db.delete(row)
        await db.flush()

    async def publish(
        self,
        db: AsyncSession,
        project_id: UUID,
        capability_id: UUID,
        model_resource_id: UUID | None,
        assets: AssetService,
        resources: ResourceService,
    ) -> CapabilityVersion:
        cap = await db.scalar(
            select(AiCapability).where(
                AiCapability.id == capability_id, AiCapability.project_id == project_id
            )
        )
        if cap is None:
            raise CapabilityMissing

        # 解析资产发布版本（agent/tool/workflow 需要）
        asset_id = cap.asset_id
        asset_version = None
        asset_config: dict[str, Any] = {}
        dependencies: dict[str, Any] = {}
        if asset_id is not None:
            owner_asset = await db.scalar(
                select(AiAsset.id).where(AiAsset.id == asset_id, AiAsset.project_id == project_id)
            )
            if owner_asset is None:
                raise DependencyUnresolved("引用的资产不存在或不属于当前项目")
            published = await assets.published_version(db, asset_id)
            asset_version = published.version
            asset_config = published.config_snapshot
            dependencies = await self.resolve_dependencies(db, project_id, asset_config)

        # 校验模型资源
        if model_resource_id is not None:
            await resources.get(db, project_id, model_resource_id)

        # 锁定 MCP 连接资源（Tool 依赖的内部 MCP Server）
        mcp_servers = await self._resolve_mcp_servers(db, project_id, dependencies, asset_config)
        if mcp_servers:
            dependencies = {**dependencies, "mcp_servers": mcp_servers}

        version = await self._next_version(db, capability_id)
        row = AiCapabilityVersion(
            capability_id=capability_id,
            version=version,
            stage=VersionStage.PUBLISHED,
            execution_type=cap.execution_type,
            asset_id=asset_id,
            asset_version=asset_version,
            model_resource_id=model_resource_id,
            dependencies=dependencies,
            input_schema=cap.input_schema or {},
            output_schema=cap.output_schema or {},
        )
        db.add(row)
        cap.status = AssetStatus.PUBLISHED
        await db.flush()
        return CapabilityVersion(
            id=row.id,
            capability_id=row.capability_id,
            version=row.version,
            stage=row.stage,
            execution_type=row.execution_type,
            asset_id=row.asset_id,
            asset_version=row.asset_version,
            model_resource_id=row.model_resource_id,
            dependencies=row.dependencies or {},
            input_schema=row.input_schema or {},
            output_schema=row.output_schema or {},
            created_at=row.created_at,
        )

    async def published_version(self, db: AsyncSession, capability_id: UUID) -> CapabilityVersion:
        row = await db.scalar(
            select(AiCapabilityVersion)
            .where(
                AiCapabilityVersion.capability_id == capability_id,
                AiCapabilityVersion.stage == VersionStage.PUBLISHED,
            )
            .order_by(AiCapabilityVersion.version.desc())
            .limit(1)
        )
        if row is None:
            raise NotPublished(f"Capability {capability_id} 无已发布版本")
        return CapabilityVersion(
            id=row.id,
            capability_id=row.capability_id,
            version=row.version,
            stage=row.stage,
            execution_type=row.execution_type,
            asset_id=row.asset_id,
            asset_version=row.asset_version,
            model_resource_id=row.model_resource_id,
            dependencies=row.dependencies or {},
            input_schema=row.input_schema or {},
            output_schema=row.output_schema or {},
            created_at=row.created_at,
        )

    async def version(
        self, db: AsyncSession, capability_id: UUID, version: int
    ) -> CapabilityVersion:
        row = await db.scalar(
            select(AiCapabilityVersion).where(
                AiCapabilityVersion.capability_id == capability_id,
                AiCapabilityVersion.version == version,
            )
        )
        if row is None:
            from .contracts import VersionMissing

            raise VersionMissing
        return CapabilityVersion(
            id=row.id,
            capability_id=row.capability_id,
            version=row.version,
            stage=row.stage,
            execution_type=row.execution_type,
            asset_id=row.asset_id,
            asset_version=row.asset_version,
            model_resource_id=row.model_resource_id,
            dependencies=row.dependencies or {},
            input_schema=row.input_schema or {},
            output_schema=row.output_schema or {},
            created_at=row.created_at,
        )

    async def _resolve_mcp_servers(
        self,
        db: AsyncSession,
        project_id: UUID,
        dependencies: dict[str, Any],
        asset_config: dict[str, Any],
    ) -> dict[str, Any]:
        """把 Tool 引用的 MCP 连接资源解析进发布快照（仅连接配置，不含密钥）。"""
        from .models import AiResource

        referenced: set[str] = set()
        # Tool 类型 Capability：资产自身即 MCP Tool 定义
        if asset_config.get("tool_type") == "mcp" and asset_config.get("mcp_server_id"):
            referenced.add(str(asset_config["mcp_server_id"]))
        tools: Any = dependencies.get("tools") or []
        entries = cast(list[Any], tools) if isinstance(tools, list) else []
        for tool in entries:
            spec: Any = cast(dict[str, Any], tool) if isinstance(tool, dict) else {}
            ref: Any = spec.get("mcp_server_id") if spec else None
            if ref:
                referenced.add(str(ref))
        resolved: dict[str, Any] = {}
        for ref in sorted(referenced):
            try:
                server_id = UUID(ref)
            except ValueError:
                raise DependencyUnresolved(f"非法 MCP 连接引用: {ref}") from None
            row = await db.scalar(
                select(AiResource).where(
                    AiResource.id == server_id, AiResource.project_id == project_id
                )
            )
            if row is None or not row.enabled:
                raise DependencyUnresolved(f"MCP 连接资源不可用: {ref}")
            if row.type != "mcp_connection":
                raise DependencyUnresolved(f"资源类型不是 mcp_connection: {ref}")
            from . import mcp_registry

            server = mcp_registry.resolve(row.config or {})
            resolved[ref] = {
                "server": server.name,
                "transport": server.transport,
                "command": server.command,
                "args": list(server.args),
                "url": server.url,
            }
        return resolved

    @staticmethod
    async def _next_version(db: AsyncSession, capability_id: UUID) -> int:
        current = await db.scalar(
            select(func.max(AiCapabilityVersion.version)).where(
                AiCapabilityVersion.capability_id == capability_id
            )
        )
        return (current or 0) + 1

    async def resolve_dependencies(
        self, db: AsyncSession, project_id: UUID, config: dict[str, Any]
    ) -> dict[str, list[dict[str, Any]]]:
        """锁定资产 config 中引用的 Skill/Tool/Prompt 等依赖的已发布版本。"""
        result: dict[str, list[dict[str, Any]]] = {}
        references: tuple[tuple[str, Any], ...] = (
            ("skills", config.get("skills")),
            ("tools", config.get("tools")),
        )
        for ref_type, refs in references:
            locked: list[dict[str, Any]] = []
            entries = cast(list[Any], refs) if isinstance(refs, list) else []
            for ref in entries:
                if not isinstance(ref, dict) or "asset_id" not in ref:
                    continue
                ref_id = UUID(str(cast(dict[str, Any], ref)["asset_id"]))
                row = await db.scalar(
                    select(AiAsset).where(AiAsset.id == ref_id, AiAsset.project_id == project_id)
                )
                if row is None:
                    raise DependencyUnresolved(f"依赖资产不存在: {ref_id}")
                published = await db.scalar(
                    select(AiAssetVersion)
                    .where(
                        AiAssetVersion.asset_id == ref_id,
                        AiAssetVersion.stage == VersionStage.PUBLISHED,
                    )
                    .order_by(AiAssetVersion.version.desc())
                    .limit(1)
                )
                if published is None:
                    raise DependencyUnresolved(f"依赖资产未发布: {row.name}")
                locked.append(
                    {"asset_id": str(ref_id), "name": row.name, "version": published.version}
                )
            if locked:
                result[ref_type] = locked
        return result


class RunService:
    def __init__(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        self._sessions = sessions

    async def create(
        self,
        db: AsyncSession,
        project_id: UUID,
        actor_id: UUID | None,
        capability_id: UUID,
        capability_version: int,
        provider: str,
        input_: dict[str, Any],
        task_run_id: UUID,
        idempotency_key: UUID | None,
    ) -> Run:
        row = AiRun(
            project_id=project_id,
            actor_id=actor_id,
            capability_id=capability_id,
            capability_version=capability_version,
            provider=provider,
            input=input_,
            task_run_id=task_run_id,
            idempotency_key=idempotency_key,
        )
        db.add(row)
        await db.flush()
        return _to_run(row)

    async def get(self, db: AsyncSession, project_id: UUID, run_id: UUID) -> Run:
        row = await db.scalar(
            select(AiRun).where(AiRun.id == run_id, AiRun.project_id == project_id)
        )
        if row is None:
            raise RunMissing
        return _to_run(row)

    async def list(
        self,
        db: AsyncSession,
        project_id: UUID,
        capability_id: UUID | None = None,
        *,
        status: str | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[Run]:
        query = select(AiRun).where(AiRun.project_id == project_id)
        if capability_id is not None:
            query = query.where(AiRun.capability_id == capability_id)
        if status is not None:
            query = query.where(AiRun.status == status)
        query = query.order_by(AiRun.created_at.desc(), AiRun.id.desc())
        if offset > 0:
            query = query.offset(offset)
        rows = await db.scalars(query.limit(max(1, min(limit, 200))))
        return [_to_run(row) for row in rows]

    async def by_task_run(self, db: AsyncSession, task_run_id: UUID) -> Run:
        row = await db.scalar(select(AiRun).where(AiRun.task_run_id == task_run_id))
        if row is None:
            raise RunMissing
        return _to_run(row)

    async def finish(
        self,
        db: AsyncSession,
        run_id: UUID,
        status: str,
        output: dict[str, Any] | None,
        error_code: str | None,
        error_message: str | None,
        usage: dict[str, Any] | None,
        trace_id: str | None,
    ) -> Run:
        row = await db.get(AiRun, run_id, with_for_update=True)
        if row is None:
            raise RunMissing
        row.status = status
        row.output = output
        row.error_code = error_code
        row.error_message = error_message
        row.usage = usage
        row.trace_id = trace_id
        await db.flush()
        return _to_run(row)


class RunEventService:
    """AI Run 事件持久化：SSE 回放与审计的事实来源。"""

    MAX_PERSISTED_EVENTS = 500

    def __init__(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        self._sessions = sessions

    async def append(
        self, db: AsyncSession, run_id: UUID, event_type: str, data: dict[str, Any]
    ) -> None:
        row = await db.scalar(select(func.max(AiRunEvent.seq)).where(AiRunEvent.run_id == run_id))
        seq = (row or 0) + 1
        if seq > self.MAX_PERSISTED_EVENTS:
            return
        db.add(AiRunEvent(run_id=run_id, seq=seq, type=event_type, data=data))
        await db.flush()

    async def since(self, db: AsyncSession, run_id: UUID, after: int) -> list[AiRunEvent]:
        rows = await db.scalars(
            select(AiRunEvent)
            .where(AiRunEvent.run_id == run_id, AiRunEvent.seq > after)
            .order_by(AiRunEvent.seq)
        )
        return list(rows)
