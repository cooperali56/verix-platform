"""业务保存适配器登记处。

真实业务模块未实现时保持为空；集成层据此返回明确 BLOCKED，而不是伪造业务保存。
仅测试夹具适配器在此登记，并在文档与 API 中标注 TEST。
"""

from __future__ import annotations

from typing import Any, Protocol
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker


class BusinessOutputSaver(Protocol):
    """业务领域服务适配器：负责真正的业务校验与保存。"""

    scene_key: str
    module: str
    is_test_fixture: bool

    async def save(
        self,
        *,
        sessions: async_sessionmaker[AsyncSession],
        project_id: UUID,
        actor_id: UUID,
        items: list[dict[str, Any]],
        business_ref: dict[str, Any],
    ) -> list[str]: ...


_SAVERS: dict[str, BusinessOutputSaver] = {}


def register(saver: BusinessOutputSaver) -> None:
    _SAVERS[saver.scene_key] = saver


def saver_for(scene_key: str) -> BusinessOutputSaver | None:
    return _SAVERS.get(scene_key)


def registered_scenes() -> dict[str, dict[str, Any]]:
    return {
        key: {
            "scene_key": key,
            "module": saver.module,
            "test_fixture": saver.is_test_fixture,
        }
        for key, saver in _SAVERS.items()
    }
