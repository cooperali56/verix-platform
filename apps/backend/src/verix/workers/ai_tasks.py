"""AI Hub Worker 任务：在真实 Celery Worker 上执行 AI Run。

复用 VERIX TaskRun 状态机与队列，不新建调度系统。
"""

from __future__ import annotations

import structlog
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from verix.modules.ai_hub.models import AiRun, RunStatus
from verix.modules.ai_hub.runtime import execute_ai_run
from verix.modules.tasks.models import TaskRun
from verix.modules.tasks.registry import HealthCheck, Result, register

log = structlog.stdlib.get_logger(__name__)

AI_TASK_KIND = "ai.execute"
AI_TASK_QUEUE = "maintenance"
AI_TASK_TIMEOUT_SECONDS = 300

TERMINAL = (RunStatus.SUCCEEDED, RunStatus.FAILED, RunStatus.CANCELLED, RunStatus.TIMED_OUT)


async def execute_ai(_check: HealthCheck, db: AsyncSession, run: TaskRun) -> tuple[bool, Result]:
    """执行与 TaskRun 关联的 AI Run；终态跳过以避免重复副作用。"""
    ai_run = await db.scalar(select(AiRun).where(AiRun.task_run_id == run.id))
    if ai_run is None:
        return True, {"executed": False}
    if ai_run.status in TERMINAL:
        # 幂等：已完成（含 Worker 重启后重投）不重复执行模型调用
        return True, {"executed": False}
    try:
        await execute_ai_run(db, ai_run)
    except Exception as exc:  # noqa: BLE001
        # 执行失败必须落到 AI Run 上，避免 Run 永久停留在 queued/running
        log.error(
            "ai_run_execution_failed",
            ai_run_id=str(ai_run.id),
            exception_type=type(exc).__name__,
        )
        ai_run.status = RunStatus.FAILED
        ai_run.error_code = "execution_failed"
        ai_run.error_message = type(exc).__name__
        await db.flush()
        return True, {"executed": False}
    return True, {"executed": True}


def register_ai_tasks() -> None:
    """注册 AI Hub Worker 任务（由应用装配显式调用，避免隐式导入副作用）。"""
    register(AI_TASK_KIND, AI_TASK_QUEUE, AI_TASK_TIMEOUT_SECONDS, execute_ai)
