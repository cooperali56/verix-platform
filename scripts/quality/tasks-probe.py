"""Exercise P05-06 through the isolated Compose stack and its actual workers."""

import asyncio
import json
import os
import sys
from datetime import UTC, datetime, timedelta
from secrets import token_hex
from uuid import UUID, uuid4

from httpx import AsyncClient, Response
from sqlalchemy import select, text

from verix.core.config import Settings
from verix.infrastructure.resources import Resources, open_resources
from verix.modules.audit.models import AuditEvent
from verix.modules.identity.credentials import PASSWORDS
from verix.modules.identity.models import AuthSession, RefreshToken, User, UserRole
from verix.modules.identity.tokens import AccessTokens
from verix.modules.tasks.models import TaskRun, TaskSchedule
from verix.workers.celery_app import EXECUTE_TASK, app

TASKS = "/api/v1/tasks"
HEALTH = "maintenance.health"
SESSIONS = "maintenance.sessions"
AUDIT = "maintenance.audit_retention"
RESETS = "maintenance.password_resets"
OWNER = "qa-tasks-owner"
VIEWER = "qa-tasks-viewer"
TERMINAL = {"failed", "succeeded", "cancelled", "timed_out"}


def expect(response: Response, status: int):
    assert response.status_code == status, (
        f"{response.request.method} {response.request.url.path}: "
        f"expected {status}, got {response.status_code}"
    )
    return response.json()


async def login(client: AsyncClient, config: Settings, username: str) -> dict[str, str]:
    body = expect(
        await client.post(
            "/api/v1/identity/login",
            headers={"Origin": config.auth_origin, "X-Verix-CSRF": "1"},
            json={"username": username, "password": os.environ["VERIX_E2E_PASSWORD"]},
        ),
        200,
    )
    client.cookies.clear()
    return {"Authorization": "Bearer " + body["access_token"]}


async def submit(client: AsyncClient, kind: str, **headers: str):
    return expect(await client.post(TASKS, json={"kind": kind}, headers=headers), 202)


async def wait_for(client: AsyncClient, task_id: str, status: str, seconds: int = 42):
    async with asyncio.timeout(seconds):
        while True:
            data = expect(await client.get(f"{TASKS}/{task_id}"), 200)
            if data["status"] == status:
                return data
            assert data["status"] not in TERMINAL, (
                f"expected {status}, got {data['status']} ({data['error_code']})"
            )
            await asyncio.sleep(0.25)


async def services(client: AsyncClient, **expected: bool):
    async with asyncio.timeout(45):
        while True:
            data = expect(await client.get(f"{TASKS}/status"), 200)
            if all(data[key] is value for key, value in expected.items()):
                return data
            await asyncio.sleep(0.5)


async def next_revision(lines, previous=None):
    async with asyncio.timeout(8):
        async for line in lines:
            if line.startswith("data:"):
                revision = json.loads(line[5:])["revision"]
                if revision != previous:
                    return revision
    raise AssertionError("Task event stream closed before the expected revision")


async def seed(resources: Resources) -> None:
    now = datetime.now(UTC)
    hashed = PASSWORDS.hash(os.environ["VERIX_E2E_PASSWORD"])
    async with resources.sessions.begin() as db:
        owner = User(
            id=uuid4(),
            username=OWNER,
            enabled=True,
            is_admin=False,
            password_hash=hashed,
            created_at=now,
        )
        viewer = User(
            id=uuid4(),
            username=VIEWER,
            enabled=True,
            is_admin=False,
            password_hash=hashed,
            created_at=now,
        )
        db.add_all([owner, viewer])
        await db.flush()
        db.add(UserRole(user_id=owner.id, role_id=UUID(int=1)))


async def expired_session(resources: Resources, count: int = 1) -> list[UUID]:
    now = datetime.now(UTC)
    refs = [uuid4() for _ in range(count)]
    async with resources.sessions.begin() as db:
        user_id = await db.scalar(select(User.id).where(User.username == VIEWER))
        db.add_all(
            [
                AuthSession(
                    id=ref,
                    user_id=user_id,
                    created_at=now - timedelta(days=10),
                    expires_at=now - timedelta(days=2),
                )
                for ref in refs
            ]
        )
    return refs


async def check_maintenance(client: AsyncClient, resources: Resources) -> None:
    now = datetime.now(UTC)
    (old_session,) = await expired_session(resources)
    new_session, old_reset, new_reset, old_event, new_event = (uuid4() for _ in range(5))
    old_token, new_token = token_hex(32), token_hex(32)
    async with resources.sessions.begin() as db:
        user_id = await db.scalar(select(User.id).where(User.username == VIEWER))
        db.add(
            AuthSession(
                id=new_session,
                user_id=user_id,
                created_at=now,
                expires_at=now + timedelta(hours=1),
            )
        )
        await db.flush()
        db.add_all(
            [
                RefreshToken(digest=old_token, session_id=old_session, issued_at=now),
                RefreshToken(digest=new_token, session_id=new_session, issued_at=now),
            ]
        )
        for key, label, shift in [(old_reset, "expired", -1), (new_reset, "valid", 1)]:
            db.add(
                User(
                    id=key,
                    username=f"qa-task-reset-{label}",
                    enabled=True,
                    is_admin=False,
                    reset_digest=token_hex(32),
                    reset_expires_at=now + timedelta(hours=shift),
                    created_at=now,
                )
            )
        for key, age in [(old_event, 181), (new_event, 179)]:
            db.add(
                AuditEvent(
                    id=key,
                    action="auth.login",
                    module="auth",
                    category="login",
                    resource="user",
                    occurred_at=now - timedelta(days=age),
                    outcome="success",
                    request_id=uuid4(),
                    before={},
                    after={},
                )
            )
    for kind in (SESSIONS, RESETS, AUDIT):
        task = await submit(client, kind)
        result = await wait_for(client, task["id"], "succeeded")
        assert result["result"]["removed"] >= 1
    async with resources.sessions() as db:
        assert await db.get(AuthSession, old_session) is None
        assert await db.get(AuthSession, new_session) is not None
        assert await db.get(RefreshToken, old_token) is None
        assert await db.get(RefreshToken, new_token) is not None
        user = await db.get(User, old_reset)
        assert user is not None and user.reset_digest is None and user.reset_expires_at is None
        user = await db.get(User, new_reset)
        assert user is not None and user.reset_digest is not None
        assert await db.get(AuditEvent, old_event) is None
        assert await db.get(AuditEvent, new_event) is not None


async def check_stream_and_delivery(client: AsyncClient) -> None:
    async with client.stream("GET", f"{TASKS}/events") as stream:
        assert stream.status_code == 200
        assert stream.headers["content-type"].startswith("text/event-stream")
        lines = stream.aiter_lines()
        original = await next_revision(lines)
        key = str(uuid4())
        task, duplicate = await asyncio.gather(
            *(submit(client, HEALTH, **{"Idempotency-Key": key}) for _ in range(2))
        )
        assert task["id"] == duplicate["id"]
        expect(
            await client.post(TASKS, json={"kind": SESSIONS}, headers={"Idempotency-Key": key}),
            409,
        )
        await asyncio.to_thread(
            app.send_task, EXECUTE_TASK, args=[task["id"]], queue="health", retry=False
        )
        assert await next_revision(lines, original) != original
    result = await wait_for(client, task["id"], "succeeded")
    assert result["progress"] == 100
    assert result["result"] == {"postgres": True, "redis": True, "rabbitmq": True}
    async with client.stream("GET", f"{TASKS}/events") as stream:
        assert stream.status_code == 200
        await next_revision(stream.aiter_lines())
        settled = expect(await client.get(f"{TASKS}/{task['id']}"), 200)
        assert settled["status"] == "succeeded" and len(settled["attempts"]) == 1


async def check_schedule(client: AsyncClient, resources: Resources) -> None:
    path = f"{TASKS}/schedules/{HEALTH}"
    query = {"schedule_kind": HEALTH}
    schedules = expect(await client.get(f"{TASKS}/schedules"), 200)
    schedule = next(item for item in schedules if item["kind"] == HEALTH)
    update = {"enabled": True, "version": schedule["version"], "interval_seconds": 60}
    enabled = expect(await client.put(path, json=update), 200)
    assert enabled["enabled"] and enabled["next_run_at"]
    expect(await client.put(path, json=update), 409)
    async with resources.sessions.begin() as db:
        schedule = await db.get(TaskSchedule, HEALTH, with_for_update=True)
        schedule.next_run_at = datetime.now(UTC) - timedelta(seconds=1)
    async with asyncio.timeout(15):
        while True:
            history = expect(await client.get(TASKS, params=query), 200)
            if history["items"]:
                break
            await asyncio.sleep(0.25)
    await wait_for(client, history["items"][0]["id"], "succeeded")
    await asyncio.sleep(3)
    assert expect(await client.get(TASKS, params=query), 200)["total"] == 1
    disabled = expect(
        await client.put(path, json={**update, "enabled": False, "version": enabled["version"]}),
        200,
    )
    assert not disabled["enabled"] and disabled["next_run_at"] is None


async def check_lifecycle(client: AsyncClient, resources: Resources) -> None:
    await expired_session(resources)
    async with resources.sessions.begin() as db:
        await db.execute(
            text("""
            CREATE FUNCTION qa_task_reject_delete() RETURNS trigger
            LANGUAGE plpgsql AS $$
            BEGIN
                RAISE EXCEPTION 'Injected session cleanup failure';
            END;
            $$
            """)
        )
        await db.execute(
            text("""
            CREATE TRIGGER qa_task_reject_delete BEFORE DELETE ON identity_sessions
            FOR EACH STATEMENT EXECUTE FUNCTION qa_task_reject_delete()
            """)
        )
    try:
        task = await submit(client, SESSIONS)
        failed = await wait_for(client, task["id"], "failed")
        assert failed["error_code"] == "execution_failed"
        assert failed["attempts"][0]["status"] == "failed"
    finally:
        async with resources.sessions.begin() as db:
            await db.execute(text("DROP TRIGGER qa_task_reject_delete ON identity_sessions"))
            await db.execute(text("DROP FUNCTION qa_task_reject_delete()"))

    async with resources.sessions.begin() as db:
        await db.execute(text("LOCK TABLE identity_sessions IN SHARE MODE"))
        task = await submit(client, SESSIONS)
        timed_out = await wait_for(client, task["id"], "timed_out")
        assert timed_out["error_code"] == "task_timeout"
        assert timed_out["attempts"][0]["status"] == "timed_out"
    retried = expect(await client.post(f"{TASKS}/{task['id']}/retry"), 200)
    assert retried["id"] == task["id"] and retried["status"] == "queued"
    succeeded = await wait_for(client, task["id"], "succeeded")
    assert {attempt["status"] for attempt in succeeded["attempts"]} == {
        "timed_out",
        "succeeded",
    }
    expect(await client.post(f"{TASKS}/{task['id']}/cancel"), 409)

    await expired_session(resources, 201)
    async with resources.sessions.begin() as db:
        await db.execute(text("LOCK TABLE identity_sessions IN SHARE MODE"))
        task = await submit(client, SESSIONS)
        await wait_for(client, task["id"], "running")
        cancellation = asyncio.create_task(client.post(f"{TASKS}/{task['id']}/cancel"))
        async with asyncio.timeout(5):
            while not await db.scalar(
                text("""
                SELECT EXISTS (
                    SELECT 1 FROM pg_stat_activity
                    WHERE wait_event_type = 'Lock'
                    AND query LIKE 'SELECT task_runs.%FOR UPDATE'
                    AND query NOT LIKE '%SKIP LOCKED'
                )
            """)
            ):
                await db.execute(text("SELECT pg_stat_clear_snapshot()"))
                await asyncio.sleep(0.05)
    requested = expect(await cancellation, 200)
    assert requested["status"] == "cancel_requested" and requested["cancel_requested_at"]
    cancelled = await wait_for(client, task["id"], "cancelled")
    assert cancelled["attempts"][0]["status"] == "cancelled"
    assert 0 < cancelled["progress"] < 100


async def basic(client: AsyncClient, config: Settings, resources: Resources) -> None:
    await seed(resources)
    viewer = await login(client, config, VIEWER)
    expect(await client.get(TASKS), 401)
    expect(await client.get(TASKS, headers=viewer), 403)
    expect(await client.get(f"{TASKS}/events", headers=viewer), 403)
    denied = await client.post(TASKS, headers=viewer, json={"kind": HEALTH})
    expect(denied, 403)
    client.headers.update(await login(client, config, OWNER))
    expect(await client.post(TASKS, json={"kind": "unregistered"}), 422)
    expect(await client.post(TASKS, json={"kind": HEALTH, "password": token_hex(32)}), 422)
    status = await services(client, worker=True, beat=True, broker=True, redis=True)
    assert {queue["name"] for queue in status["queues"]} == {"maintenance", "health"}
    await check_stream_and_delivery(client)
    await check_schedule(client, resources)
    await check_lifecycle(client, resources)
    await check_maintenance(client, resources)
    for action, outcome in (
        ("task.submit", "denied"),
        ("task.submit", "success"),
        ("task.cancel", "success"),
        ("task.retry", "success"),
        ("task.schedule", "success"),
        ("task.finish", "success"),
        ("task.finish", "failure"),
        ("task.audit_purge", "success"),
    ):
        payload = expect(
            await client.get(
                "/api/v1/audit/events",
                params={
                    "action": action,
                    "outcome": outcome,
                    "limit": 1,
                },
            ),
            200,
        )
        assert payload["total"] > 0, (action, outcome)
    print(
        "Tasks integration passed: authorization, idempotency, SSE, scheduling, timeout, "
        "retry, active cancellation, maintenance boundaries and audit."
    )


async def recovery(client: AsyncClient, config: Settings, resources: Resources, phase: str) -> None:
    if phase == "redis-down":
        # Login intentionally fails closed without Redis. Use the existing probe session.
        async with resources.sessions() as db:
            session = await db.scalar(
                select(AuthSession)
                .join(User, User.id == AuthSession.user_id)
                .where(User.username == OWNER, AuthSession.expires_at > datetime.now(UTC))
                .order_by(AuthSession.created_at.desc())
                .limit(1)
            )
        assert session is not None
        signer = AccessTokens(bytes.fromhex(config.auth_signing_key.get_secret_value()))
        token = signer.issue(session.user_id, session.id, datetime.now(UTC), session.expires_at)
        client.headers["Authorization"] = f"Bearer {token}"
        await services(client, redis=False, broker=True)
        await expired_session(resources)
        task = await submit(client, SESSIONS)
        done = await wait_for(client, task["id"], "succeeded")
        assert done["result"]["removed"] >= 1
    else:
        client.headers.update(await login(client, config, OWNER))
        if phase == "broker-down":
            await services(client, broker=False)
            task = await submit(client, HEALTH)
            cancelled = await submit(client, HEALTH)
            assert (
                expect(await client.post(f"{TASKS}/{cancelled['id']}/cancel"), 200)["status"]
                == "cancelled"
            )
            assert expect(await client.get(f"{TASKS}/{task['id']}"), 200)["status"] == "queued"
        elif phase == "broker-up":
            await services(client, broker=True, worker=True, beat=True)
            queued = expect(await client.get(TASKS, params={"status": "queued"}), 200)
            async with resources.sessions() as db:
                last = await db.scalars(
                    select(TaskRun)
                    .where(TaskRun.kind == HEALTH)
                    .order_by(TaskRun.created_at.desc())
                    .limit(2)
                )
                cancelled, missed = list(last)
                assert cancelled.status == "cancelled" and cancelled.attempt_count == 0
                assert missed.status in {"queued", "running", "succeeded"}
                task_id = str(missed.id)
            assert queued["total"] <= 1
            await wait_for(client, task_id, "succeeded")
        elif phase == "redis-up":
            await services(client, redis=True, broker=True, worker=True, beat=True)
            task = await submit(client, HEALTH)
            done = await wait_for(client, task["id"], "succeeded")
            assert done["result"]["redis"] is True
        elif phase == "worker-running":
            await expired_session(resources)
            async with resources.sessions.begin() as db:
                await db.execute(
                    text("""
                    CREATE FUNCTION qa_task_hold_delete() RETURNS trigger
                    LANGUAGE plpgsql AS $$
                    BEGIN
                        PERFORM pg_sleep(10);
                        RETURN OLD;
                    END;
                    $$
                """)
                )
                await db.execute(
                    text("""
                    CREATE TRIGGER qa_task_hold_delete BEFORE DELETE ON identity_sessions
                    FOR EACH ROW EXECUTE FUNCTION qa_task_hold_delete()
                """)
                )
            task = await submit(client, SESSIONS)
            await wait_for(client, task["id"], "running")
        elif phase == "worker-up":
            async with resources.sessions.begin() as db:
                await db.execute(text("DROP TRIGGER qa_task_hold_delete ON identity_sessions"))
                await db.execute(text("DROP FUNCTION qa_task_hold_delete()"))
                crashed = await db.scalar(
                    select(TaskRun)
                    .where(TaskRun.kind == SESSIONS)
                    .order_by(TaskRun.created_at.desc())
                    .limit(1)
                )
            assert crashed is not None
            result = await wait_for(client, str(crashed.id), "succeeded", seconds=55)
            assert len(result["attempts"]) >= 2
            assert any(attempt["error_code"] == "worker_lost" for attempt in result["attempts"])
            await services(client, worker=True, beat=True)
        else:
            raise AssertionError("Unknown recovery phase")
    print(f"Tasks integration passed: {phase}.")


async def main() -> None:
    config = Settings.model_validate({})
    phase = sys.argv[1]
    async with (
        open_resources(config) as resources,
        AsyncClient(base_url="http://gateway:8080", timeout=12, trust_env=False) as client,
    ):
        if phase == "basic":
            await basic(client, config, resources)
        else:
            await recovery(client, config, resources, phase)


asyncio.run(main())
