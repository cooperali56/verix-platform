"""Batch 04 测试专用集成夹具。

明确标注为 TEST：仅用于验证 Scene / Binding / Runtime / 采用 / 反馈链路，
不代表任何真实业务模块。生产场景（testcase.generate、api.test.execute）
的保存适配器故意保持未注册，采用阶段将返回 BLOCKED。
"""

from __future__ import annotations

import json
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import text

from .business_adapters import BusinessOutputSaver, register
from .integration import ContextData, DomainContextProvider, register_context_provider

TEST_SCENE_KEY = "test.integration.echo"


class FixtureContextProvider(DomainContextProvider):
    scene_key = TEST_SCENE_KEY

    async def load(
        self, *, project_id: UUID, actor_id: UUID, request: dict[str, Any]
    ) -> ContextData:
        """测试上下文：只提供请求中显式给出的 requirement，不读取任何业务库。"""
        requirement = str(request.get("requirement") or "")
        return ContextData(
            values={"requirement": requirement},
            sources={"requirement": "fixture:request"},
        )


class FixtureSaver(BusinessOutputSaver):
    scene_key = TEST_SCENE_KEY
    module = "ai_hub_test_fixture"
    is_test_fixture = True

    async def save(
        self,
        *,
        sessions: Any,
        project_id: UUID,
        actor_id: UUID,
        items: list[dict[str, Any]],
        business_ref: dict[str, Any],
    ) -> list[str]:
        """把候选写入集成测试表（不是生产业务表）。"""
        created: list[str] = []
        async with sessions.begin() as db:
            for item in items:
                object_id = str(uuid4())
                await db.execute(
                    text(
                        "INSERT INTO ai_fixture.objects "
                        "(id, project_id, actor_id, title, payload) "
                        "VALUES (:id, :pid, :aid, :title, :payload)"
                    ),
                    {
                        "id": object_id,
                        "pid": project_id,
                        "aid": actor_id,
                        "title": str(item.get("title") or ""),
                        "payload": json.dumps(item, ensure_ascii=False),
                    },
                )
                created.append(object_id)
        return created


FIXTURE_SCHEMA_DDL = "CREATE SCHEMA IF NOT EXISTS ai_fixture"

FIXTURE_TABLE_DDL = """
CREATE TABLE IF NOT EXISTS ai_fixture.objects (
    id text PRIMARY KEY,
    project_id uuid NOT NULL,
    actor_id uuid NOT NULL,
    title text NOT NULL,
    payload jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
)
"""


async def ensure_fixture_table(sessions: Any) -> None:
    """测试夹具自建表：不进入生产迁移，避免污染正式 schema。"""
    async with sessions.begin() as db:
        await db.execute(text(FIXTURE_SCHEMA_DDL))
        await db.execute(text(FIXTURE_TABLE_DDL))


def install() -> None:
    register_context_provider(FixtureContextProvider())
    register(FixtureSaver())
