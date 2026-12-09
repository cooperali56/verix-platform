"""P07 异步可靠执行：VERIX TaskRun 状态机 + 恢复 + 幂等 + 取消 + 超时（真实 PostgreSQL）。

直接驱动 runtime.py 真实函数验证持久化状态机；不依赖 Celery 队列进程。
"""
from __future__ import annotations

import asyncio
import os
import sys
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))
from verix.modules.tasks.models import TaskAttempt, TaskRun, TaskStatus  # noqa: E402
from verix.modules.tasks.registry import TASKS, register  # noqa: E402
from verix.workers import runtime  # noqa: E402

from pocutil import Reporter  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
DB_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"


async def main() -> None:
    r = Reporter("P07_async_reliable_execution")
    engine = create_async_engine(DB_URL, pool_pre_ping=True)
    sessions = async_sessionmaker(engine, expire_on_commit=False)

    # 清理本实验残留（可重复运行）
    async with sessions.begin() as db:
        poc_ids = select(TaskRun.id).where(TaskRun.kind == "poc.counter")
        await db.execute(delete(TaskAttempt).where(TaskAttempt.task_id.in_(poc_ids)))
        await db.execute(delete(TaskRun).where(TaskRun.kind == "poc.counter"))

    # 注册受控副作用任务：每次执行 counter+1
    async def counter_handler(_check, db, run: TaskRun):
        current = int((run.result or {}).get("counter", 0))
        run.result = {"counter": current + 1}
        return True, run.result

    register("poc.counter", "maintenance", 10, counter_handler)

    # 1. 提交任务（带幂等键）
    async with sessions.begin() as db:
        run = TaskRun(
            kind="poc.counter", queue="maintenance", actor_id=uuid4(), idempotency_key=uuid4()
        )
        db.add(run)
        await db.flush()
        task_id = run.id
        r.check("任务提交后状态为 queued", run.status == TaskStatus.QUEUED)
        r.check("任务持久化到 PostgreSQL（有 id）", task_id is not None)

    # 2. 幂等：重复提交相同 idempotency_key 被唯一约束拒绝
    dup_blocked = False
    async with sessions.begin() as db:
        original = await db.get(TaskRun, task_id)
        dup = TaskRun(
            kind="poc.counter", queue="maintenance",
            actor_id=original.actor_id, idempotency_key=original.idempotency_key,
        )
        db.add(dup)
        try:
            await db.flush()
        except Exception:  # noqa: BLE001
            dup_blocked = True
            await db.rollback()
    r.check("幂等：重复 idempotency_key 被数据库唯一约束拒绝", dup_blocked)

    # 3. claim → running → 执行 → succeeded
    class _Res:
        def __init__(self, sm, eng):
            self.sessions = sm
            self.engine = eng

    resources = _Res(sessions, engine)
    claim = await runtime._claim(resources, task_id)
    r.check("claim 将任务置为 running 并记录 attempt", claim is not None and claim[0] == 1)
    async with sessions() as db:
        run = await db.get(TaskRun, task_id)
        r.check("running 状态已持久化", run.status == TaskStatus.RUNNING and run.attempt_count == 1)

    attempt = claim[0]
    done = await runtime._batch(resources, task_id, attempt)
    r.check("受控副作用执行一次且结果计数为 1", done is True)
    async with sessions() as db:
        run = await db.get(TaskRun, task_id)
        r.check("任务完成状态 succeeded 持久化", run.status == TaskStatus.SUCCEEDED)
        r.check("结果持久化（counter=1）", run.result == {"counter": 1})

    # 4. Worker 中断恢复：构造 stale lease 的 running 任务 → _recover → retry
    async with sessions.begin() as db:
        lost = TaskRun(kind="poc.counter", queue="maintenance", actor_id=uuid4(), status=TaskStatus.RUNNING)
        lost.lease_until = datetime.now(UTC) - timedelta(seconds=1)
        lost.attempt_count = 1
        db.add(lost)
        await db.flush()
        db.add(TaskAttempt(task_id=lost.id, number=1, status=TaskStatus.RUNNING, started_at=datetime.now(UTC)))
        await db.flush()
        lost_id = lost.id
    async with sessions.begin() as db:
        await runtime._recover(db, datetime.now(UTC))
    async with sessions() as db:
        lost = await db.get(TaskRun, lost_id)
        r.check(
            "Worker 中断恢复：stale lease 任务被重新排队（worker_lost → retry）",
            lost.status == TaskStatus.QUEUED and lost.error_code == "worker_lost",
            f"status={lost.status} err={lost.error_code}",
        )

    # 5. 取消：queued 任务取消 → cancelled
    async with sessions.begin() as db:
        cancel_run = TaskRun(kind="poc.counter", queue="maintenance", actor_id=uuid4(), status=TaskStatus.QUEUED)
        db.add(cancel_run)
        await db.flush()
        cancel_id = cancel_run.id
    async with sessions.begin() as db:
        cr = await db.get(TaskRun, cancel_id, with_for_update=True)
        cr.status = TaskStatus.CANCELLED
        cr.cancel_requested_at = datetime.now(UTC)
    async with sessions() as db:
        cr = await db.get(TaskRun, cancel_id)
        r.check("取消：queued 任务可标记 cancelled 并持久化", cr.status == TaskStatus.CANCELLED)

    # 6. 超时：_record_error → timed_out
    async with sessions.begin() as db:
        to = TaskRun(kind="poc.counter", queue="maintenance", actor_id=uuid4(), status=TaskStatus.RUNNING)
        to.lease_until = datetime.now(UTC) + timedelta(seconds=30)
        to.attempt_count = 1
        db.add(to)
        await db.flush()
        db.add(TaskAttempt(task_id=to.id, number=1, status=TaskStatus.RUNNING, started_at=datetime.now(UTC)))
        await db.flush()
        to_id = to.id
    await runtime._record_error(resources, to_id, 1, TaskStatus.TIMED_OUT, "task_timeout")
    async with sessions() as db:
        to = await db.get(TaskRun, to_id)
        r.check("超时：任务被标记 timed_out 且错误码持久化", to.status == TaskStatus.TIMED_OUT and to.error_code == "task_timeout")

    await engine.dispose()
    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "p07_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
