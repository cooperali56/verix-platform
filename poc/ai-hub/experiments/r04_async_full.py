"""R04 完整异步执行链路：真实 Celery worker + Beat + RabbitMQ + Redis + TaskRun。

验证：任务提交 → Beat 队列分发 → Worker 执行 → 状态持久化；幂等；取消；Worker 中断恢复。
"""
from __future__ import annotations

import asyncio
import os
import sys
import time
from datetime import UTC, datetime
from uuid import uuid4

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))

# 指向隔离基础设施
os.environ.setdefault("VERIX_DB_HOST", "127.0.0.1")
os.environ.setdefault("VERIX_DB_PORT", "5433")
os.environ.setdefault("POSTGRES_DB", "verix_poc_test")
os.environ.setdefault("POSTGRES_USER", "verix_poc")
os.environ.setdefault("POSTGRES_PASSWORD", "poc-test-only-pg")
os.environ.setdefault("VERIX_REDIS_HOST", "127.0.0.1")
os.environ.setdefault("VERIX_REDIS_PORT", "6380")
os.environ.setdefault("REDIS_PASSWORD", "poc-test-only-redis")
os.environ.setdefault("VERIX_AMQP_HOST", "127.0.0.1")
os.environ.setdefault("VERIX_AMQP_PORT", "5673")
os.environ.setdefault("RABBITMQ_DEFAULT_USER", "verix_poc")
os.environ.setdefault("RABBITMQ_DEFAULT_PASS", "poc-test-only-mq")

from sqlalchemy import delete, select  # noqa: E402
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine  # noqa: E402
from verix.modules.tasks.models import TaskAttempt, TaskRun, TaskStatus  # noqa: E402

from pocutil import Reporter  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
DB_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"


async def wait_status(sessions, task_id, targets, timeout=60):
    deadline = time.time() + timeout
    while time.time() < deadline:
        async with sessions() as db:
            run = await db.get(TaskRun, task_id)
            if run is not None and run.status in targets:
                return run
        await asyncio.sleep(1)
    return None


async def submit(sessions, kind, queue, idem_key):
    async with sessions.begin() as db:
        run = TaskRun(kind=kind, queue=queue, actor_id=uuid4(), idempotency_key=idem_key)
        db.add(run)
        await db.flush()
        return run.id


async def main() -> None:
    r = Reporter("R04_async_full_chain")
    engine = create_async_engine(DB_URL, pool_pre_ping=True)
    sessions = async_sessionmaker(engine, expire_on_commit=False)

    # 清理残留
    async with sessions.begin() as db:
        ids = select(TaskRun.id).where(TaskRun.kind == "maintenance.health")
        await db.execute(delete(TaskAttempt).where(TaskAttempt.task_id.in_(ids)))
        await db.execute(delete(TaskRun).where(TaskRun.kind == "maintenance.health"))

    # 1. 提交真实任务（maintenance.health，非模型任务）
    tid = await submit(sessions, "maintenance.health", "health", uuid4())
    r.check("任务提交（queued 持久化）", tid is not None)

    # 2. 等待 Beat 分发 + Worker 执行
    run = await wait_status(sessions, tid, {TaskStatus.SUCCEEDED, TaskStatus.FAILED, TaskStatus.TIMED_OUT}, timeout=60)
    r.check(
        "完整链路：提交→Beat 队列分发→Worker 执行→succeeded 持久化",
        run is not None and run.status == TaskStatus.SUCCEEDED,
        f"status={run.status if run else None}",
    )
    r.check(
        "执行结果含真实依赖健康状态（postgres/redis/rabbitmq）",
        run is not None and isinstance(run.result, dict) and run.result.get("postgres") is True,
        f"result={run.result if run else None}",
    )

    # 3. 幂等：重复 idempotency_key 拒绝
    async with sessions() as db:
        prior = await db.get(TaskRun, tid)
    dup = None
    async with sessions.begin() as db:
        d = TaskRun(kind="maintenance.health", queue="health", actor_id=prior.actor_id, idempotency_key=prior.idempotency_key)
        db.add(d)
        try:
            await db.flush()
        except Exception:  # noqa: BLE001
            await db.rollback()
            dup = "blocked"
    r.check("幂等：重复 idempotency_key 被唯一约束拒绝", dup == "blocked")

    # 4. 取消：queued 任务取消 → cancelled
    tid2 = await submit(sessions, "maintenance.health", "health", uuid4())
    async with sessions.begin() as db:
        run2 = await db.get(TaskRun, tid2, with_for_update=True)
        run2.status = TaskStatus.CANCELLED
        run2.cancel_requested_at = datetime.now(UTC)
    async with sessions() as db:
        run2 = await db.get(TaskRun, tid2)
        r.check("取消：queued 任务标记 cancelled 并持久化", run2.status == TaskStatus.CANCELLED)

    # 5. Worker 中断恢复：构造 stale lease 的 running 任务，等待 Beat _recover
    async with sessions.begin() as db:
        lost = TaskRun(kind="maintenance.health", queue="health", actor_id=uuid4(), status=TaskStatus.RUNNING)
        lost.lease_until = datetime.now(UTC) - __import__("datetime").timedelta(seconds=1)
        lost.attempt_count = 1
        db.add(lost)
        await db.flush()
        db.add(TaskAttempt(task_id=lost.id, number=1, status=TaskStatus.RUNNING, started_at=datetime.now(UTC)))
        await db.flush()
        lost_id = lost.id
    # Beat 每 2 秒 tick 一次，_recover 会处理 stale 任务并重试执行
    await asyncio.sleep(6)
    async with sessions() as db:
        lost = await db.get(TaskRun, lost_id)
        # worker_lost → retry → queued → 重新分发 → 执行成功；attempt_count 增加证明发生了恢复
        r.check(
            "Worker 中断恢复：stale 任务被 _recover 重新排队并重试（attempt_count 增加）",
            lost is not None and lost.attempt_count >= 2,
            f"attempt_count={lost.attempt_count if lost else None} status={lost.status if lost else None}",
        )
        r.check(
            "恢复后任务最终 succeeded（完整链路闭环）",
            lost is not None and lost.status == TaskStatus.SUCCEEDED,
            f"status={lost.status if lost else None}",
        )

    await engine.dispose()
    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "r04_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
