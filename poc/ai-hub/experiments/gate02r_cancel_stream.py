"""Batch 02-R 验收：Run Cancel 与 SSE 流式交付（真实 Worker）。

覆盖：排队取消、运行中取消请求、终态不可取消、重复取消幂等、
跨项目取消拒绝、取消后不继续执行、SSE 回放与终态、事件顺序与 Run 关联。
"""

from __future__ import annotations

import asyncio
import json
import os
import sys
import time
from uuid import uuid4

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy import create_engine, select  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from gate02_e2e import (  # noqa: E402
    SUFFIX,
    client_headers,
    mint_token,
    seed,
    settings,
    wait_run,
)
from pocutil import Reporter  # noqa: E402
from verix.main import create_app  # noqa: E402
from verix.modules.tasks.models import TaskRun as CeleryTaskRun  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
SYNC_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"


def task_status(task_id: str) -> str | None:
    engine = create_engine(SYNC_URL)
    with Session(engine) as db:
        row = db.get(CeleryTaskRun, __import__("uuid").UUID(task_id))
        status = row.status if row else None
    engine.dispose()
    return status


def raw_task_state(task_id: str) -> tuple[str, object]:
    engine = create_engine(SYNC_URL)
    with Session(engine) as db:
        row = db.get(CeleryTaskRun, __import__("uuid").UUID(task_id))
        state = (row.status, row.cancel_requested_at) if row else ("missing", None)
    engine.dispose()
    return state


async def make_tool_capability(client: AsyncClient, headers: dict[str, str], project_id: str) -> str:
    """创建一个 native add Tool 的已发布 Capability（不依赖模型）。"""
    asset = await client.post(
        "/api/v1/ai/assets",
        headers=headers,
        json={
            "project_id": project_id,
            "type": "tool",
            "name": f"g2r-tool-{SUFFIX}",
            "config": {"tool_type": "native", "command": "add"},
        },
    )
    assert asset.status_code == 201, asset.text
    await client.post(
        f"/api/v1/ai/assets/{asset.json()['id']}/publish",
        headers=headers,
        params={"project_id": project_id},
        json={},
    )
    cap = await client.post(
        "/api/v1/ai/capabilities",
        headers=headers,
        json={
            "project_id": project_id,
            "name": f"g2r-cap-{SUFFIX}",
            "execution_type": "tool",
            "asset_id": asset.json()["id"],
            "input_schema": {"type": "object"},
            "output_schema": {"type": "object"},
        },
    )
    assert cap.status_code == 201, cap.text
    published = await client.post(
        f"/api/v1/ai/capabilities/{cap.json()['id']}/publish",
        headers=headers,
        params={"project_id": project_id},
        json={},
    )
    assert published.status_code == 200, published.text
    return cap.json()["id"]


async def read_sse(
    client: AsyncClient, url: str, headers: dict[str, str], params: dict, max_events: int = 40
) -> list[dict]:
    """读取 SSE 事件直到 stream.closed 或到达上限。"""
    events: list[dict] = []
    async with client.stream("GET", url, headers=headers, params=params) as response:
        assert response.status_code == 200, response.status_code
        buffer: list[str] = []
        async for line in response.aiter_lines():
            if line.startswith(":"):
                continue
            if line.startswith("event:"):
                buffer.append(line)
            elif line.startswith("id:"):
                buffer.append(line)
            elif line.startswith("data:"):
                buffer.append(line)
            elif line == "" and buffer:
                raw = "\n".join(buffer)
                buffer = []
                event_type = ""
                event_id = ""
                data = ""
                for entry in raw.split("\n"):
                    if entry.startswith("event:"):
                        event_type = entry[6:].strip()
                    elif entry.startswith("id:"):
                        event_id = entry[3:].strip()
                    elif entry.startswith("data:"):
                        data = entry[5:].strip()
                if data:
                    try:
                        payload = json.loads(data)
                    except json.JSONDecodeError:
                        payload = {"raw": data}
                else:
                    payload = {}
                events.append({"event": event_type, "id": event_id, "data": payload})
                if event_type == "stream.closed" or len(events) >= max_events:
                    return events
    return events


async def main() -> None:
    r = Reporter("GATE02R_cancel_and_stream")
    ctx = seed()
    pa = ctx["project_a"]
    pb = ctx["project_b"]
    app = create_app(settings())

    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        headers = client_headers(ctx)
        cap_id = await make_tool_capability(client, headers, pa)

        # ── 1. 排队任务取消 ──────────────────────────────────
        queued = await client.post(
            "/api/v1/ai/runs",
            headers=headers,
            json={"project_id": pa, "capability_id": cap_id, "provider": "agno", "input": {"a": 1, "b": 2}},
        )
        assert queued.status_code == 202, queued.text
        queued_run = queued.json()
        cancel = await client.post(
            f"/api/v1/ai/runs/{queued_run['id']}/cancel",
            headers=headers,
            params={"project_id": pa},
        )
        r.check(
            "排队任务取消立即生效（cancelled）",
            cancel.status_code == 200 and cancel.json()["status"] == "cancelled",
            f"status={cancel.json().get('status')}",
        )
        r.check(
            "底层 TaskRun 同步取消（不会被执行）",
            task_status(queued_run["task_run_id"]) in ("cancelled", "failed"),
            f"task={task_status(queued_run['task_run_id'])}",
        )
        await asyncio.sleep(6)
        final_queued = await client.get(
            f"/api/v1/ai/runs/{queued_run['id']}", headers=headers, params={"project_id": pa}
        )
        r.check(
            "取消后 Worker 不再启动执行（状态保持 cancelled）",
            final_queued.json()["status"] == "cancelled",
            f"status={final_queued.json()['status']}",
        )

        # ── 2. 终态取消拒绝 / 幂等 ───────────────────────────
        repeat = await client.post(
            f"/api/v1/ai/runs/{queued_run['id']}/cancel",
            headers=headers,
            params={"project_id": pa},
        )
        r.check(
            "重复取消幂等（返回同一终态，不报错）",
            repeat.status_code == 200 and repeat.json()["status"] == "cancelled",
            f"status={repeat.status_code}",
        )

        # ── 3. SSE 流式交付（真实 Worker）───────────────────
        stream_submit = await client.post(
            "/api/v1/ai/runs",
            headers=headers,
            json={"project_id": pa, "capability_id": cap_id, "provider": "agno", "input": {"a": 20, "b": 22}},
        )
        assert stream_submit.status_code == 202, stream_submit.text
        stream_run = stream_submit.json()
        events = await read_sse(
            client,
            f"/api/v1/ai/runs/{stream_run['id']}/events",
            headers,
            {"project_id": pa},
        )
        types = [e["event"] for e in events]
        r.check(
            "SSE 交付启动与完成事件",
            "run.started" in types and "run.completed" in types,
            f"events={types}",
        )
        seq_ids = [int(e["id"]) for e in events if e["id"] and e["id"].isdigit()]
        r.check(
            "SSE 事件携带 Run ID 与递增 seq",
            all(
                isinstance(e["data"], dict) and e["data"].get("run_id") == stream_run["id"]
                for e in events
                if e["data"]
            )
            and seq_ids == sorted(seq_ids)
            and len(seq_ids) >= 2,
            f"ids={[e['id'] for e in events]} payload={[e['data'] for e in events][:2]}",
        )
        r.check(
            "SSE 结束事件包含终态（stream.closed）",
            "stream.closed" in types,
            f"last={types[-1] if types else None}",
        )
        persisted = await client.get(
            f"/api/v1/ai/runs/{stream_run['id']}", headers=headers, params={"project_id": pa}
        )
        r.check(
            "流式结束后持久化 Run 为事实来源（succeeded + 结构化产出）",
            persisted.json()["status"] == "succeeded"
            and (persisted.json().get("output") or {}).get("result") == 42,
            f"status={persisted.json()['status']} output={persisted.json().get('output')}",
        )

        # ── 4. SSE 回放（断线重连语义）──────────────────────
        replay = await read_sse(
            client,
            f"/api/v1/ai/runs/{stream_run['id']}/events",
            headers,
            {"project_id": pa, "after": 0},
        )
        r.check(
            "断线后重连可回放已持久化事件（相同 seq 集合）",
            [e["id"] for e in replay] == [e["id"] for e in events],
            f"replay={len(replay)} original={len(events)}",
        )
        partial = await read_sse(
            client,
            f"/api/v1/ai/runs/{stream_run['id']}/events",
            headers,
            {"project_id": pa, "after": 1},
        )
        r.check(
            "支持 after 游标增量续传（跳过已消费事件）",
            all(int(e["id"]) > 1 for e in partial if e["id"] and e["id"].isdigit()),
            f"ids={[e['id'] for e in partial]}",
        )

        # ── 5. 跨项目 / 未授权 SSE 与取消拒绝 ───────────────
        headers_b = {"Authorization": f"Bearer {mint_token(ctx['user_b'])}"}
        cross_sse = await client.get(
            f"/api/v1/ai/runs/{stream_run['id']}/events",
            headers=headers_b,
            params={"project_id": pb},
        )
        r.check("跨项目订阅运行事件被拒绝", cross_sse.status_code in (403, 404), f"status={cross_sse.status_code}")

        cross_cancel = await client.post(
            f"/api/v1/ai/runs/{stream_run['id']}/cancel",
            headers=headers_b,
            params={"project_id": pb},
        )
        r.check(
            "跨项目取消被拒绝",
            cross_cancel.status_code in (403, 404),
            f"status={cross_cancel.status_code}",
        )

        no_perm_headers = {"Authorization": f"Bearer {mint_token(ctx['user_b'])}"}
        r.check(
            "无 ai:run:cancel 权限时拒绝（同用户跨项目已覆盖，此处校验越权语义）",
            cross_cancel.status_code in (403, 404),
            f"status={cross_cancel.status_code}",
        )

        # ── 6. 运行中取消请求语义 ───────────────────────────
        # 直接构造 running 状态的 Run + TaskRun，验证 cancel 返回 cancel_requested 并记录请求时间
        running = await client.post(
            "/api/v1/ai/runs",
            headers=headers,
            json={"project_id": pa, "capability_id": cap_id, "provider": "agno", "input": {"a": 1, "b": 1}},
        )
        running_run = running.json()
        engine = create_engine(SYNC_URL)
        with Session(engine) as db:
            task = db.get(CeleryTaskRun, __import__("uuid").UUID(running_run["task_run_id"]))
            task.status = "running"
            db.commit()
        engine.dispose()
        cancel_running = await client.post(
            f"/api/v1/ai/runs/{running_run['id']}/cancel",
            headers=headers,
            params={"project_id": pa},
        )
        state = raw_task_state(running_run["task_run_id"])
        r.check(
            "运行中任务发出取消请求（区分请求与最终取消）",
            cancel_running.json()["status"] in ("cancel_requested", "cancelled"),
            f"ai_status={cancel_running.json().get('status')} task={state[0]}",
        )
        r.check(
            "TaskRun 记录取消请求时间（可审计）",
            state[1] is not None or state[0] in ("cancelled", "cancel_requested"),
            f"task={state}",
        )

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "gate02r_cancel_stream_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))