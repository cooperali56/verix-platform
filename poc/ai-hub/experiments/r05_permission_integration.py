"""R05 权限集成：任务提交入口复用 VERIX RBAC（真实执行路径授权校验）。"""
from __future__ import annotations

import asyncio
import os
import sys
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "apps", "backend", "src"))
from verix.modules.identity.application import Identity  # noqa: E402
from verix.modules.identity.authorization import Forbidden  # noqa: E402
from verix.modules.identity.models import (  # noqa: E402
    AuthSession,
    RegisteredPermission,
    Role,
    RolePermission,
    User,
    UserRole,
)
from verix.modules.identity.permissions import Permission  # noqa: E402
from verix.modules.identity.rbac import Rbac  # noqa: E402
from verix.modules.identity.tokens import SESSION_LIFETIME, AccessTokens  # noqa: E402

from pocutil import Reporter  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
DB_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"
KEY = bytes.fromhex("a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90")


async def main() -> None:
    r = Reporter("R05_permission_integration")
    engine = create_async_engine(DB_URL, pool_pre_ping=True)
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    tokens = AccessTokens(KEY)
    identity = Identity(sessions, tokens, None, None)  # type: ignore[arg-type]
    rbac = Rbac(sessions, identity)

    async with sessions.begin() as db:
        # 清理
        poc_users = select(User.id).where(User.username.like("r05poc%"))
        poc_roles = select(Role.id).where(Role.name.like("r05poc%"))
        await db.execute(delete(AuthSession).where(AuthSession.user_id.in_(poc_users)))
        await db.execute(delete(UserRole).where(UserRole.user_id.in_(poc_users)))
        await db.execute(delete(RolePermission).where(RolePermission.role_id.in_(poc_roles)))
        await db.execute(delete(UserRole).where(UserRole.role_id.in_(poc_roles)))
        await db.execute(delete(Role).where(Role.name.like("r05poc%")))
        await db.execute(delete(User).where(User.username.like("r05poc%")))

        # 权限目录
        for code in (Permission.TASK_SUBMIT, Permission.TASK_READ):
            if not await db.get(RegisteredPermission, str(code)):
                db.add(RegisteredPermission(code=str(code)))

        # 两个用户：submitter（有 TASK_SUBMIT），viewer（无）
        submitter = User(username="r05poc.submitter", enabled=True, is_admin=False, created_at=datetime.now(UTC))
        viewer = User(username="r05poc.viewer", enabled=True, is_admin=False, created_at=datetime.now(UTC))
        db.add_all([submitter, viewer])
        await db.flush()

        role = Role(name="r05poc-submitter", builtin=False, enabled=True)
        db.add(role)
        await db.flush()
        db.add_all([
            RolePermission(role_id=role.id, permission_code=str(Permission.TASK_SUBMIT)),
            RolePermission(role_id=role.id, permission_code=str(Permission.TASK_READ)),
            UserRole(user_id=submitter.id, role_id=role.id),
        ])

        s1 = AuthSession(id=uuid4(), user_id=submitter.id, created_at=datetime.now(UTC), expires_at=datetime.now(UTC) + SESSION_LIFETIME)
        s2 = AuthSession(id=uuid4(), user_id=viewer.id, created_at=datetime.now(UTC), expires_at=datetime.now(UTC) + SESSION_LIFETIME)
        db.add_all([s1, s2])
        await db.flush()
        now = datetime.now(UTC)
        token_submitter = tokens.issue(submitter.id, s1.id, now, s1.expires_at)
        token_viewer = tokens.issue(viewer.id, s2.id, now, s2.expires_at)

    # 1. 有权限 token 通过 mutation("submit")（真实任务提交入口授权）
    passed = False
    async with rbac.mutation(token_submitter, Permission.TASK_SUBMIT) as (db, actor):
        passed = actor.username == "r05poc.submitter"
    r.check("真实执行路径复用 VERIX RBAC：有 TASK_SUBMIT 权限通过 mutation", passed)

    # 2. 无权限 token 被拒绝
    denied = False
    try:
        async with rbac.mutation(token_viewer, Permission.TASK_SUBMIT) as (db, actor):
            pass
    except Forbidden:
        denied = True
    r.check("无 TASK_SUBMIT 权限的 token 提交被拒绝（Forbidden）", denied)

    await engine.dispose()
    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "r05_permission_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
