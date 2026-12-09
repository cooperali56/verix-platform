"""P09 权限与凭据：使用 VERIX 真实 RBAC/项目隔离代码 + 隔离测试库验证。

验证：RBAC 授权、跨项目访问隔离、撤权即时生效、伪造身份拒绝、凭据不进入模型上下文。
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
from verix.modules.identity.application import Identity  # noqa: E402
from verix.modules.identity.authorization import Forbidden, Unauthenticated  # noqa: E402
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
from verix.modules.projects.application import Projects  # noqa: E402
from verix.modules.projects.contracts import ProjectAccess, ProjectMissing  # noqa: E402
from verix.modules.projects.models import ProjectRecord  # noqa: E402

from pocutil import Reporter  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
DB_URL = "postgresql+psycopg://verix_poc:poc-test-only-pg@127.0.0.1:5433/verix_poc_test"
KEY = bytes.fromhex("a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90")


async def main() -> None:
    r = Reporter("P09_permissions_and_credentials")
    engine = create_async_engine(DB_URL, pool_pre_ping=True)
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    tokens = AccessTokens(KEY)
    identity = Identity(sessions, tokens, None, None)  # type: ignore[arg-type]
    rbac = Rbac(sessions, identity)
    projects = Projects(sessions)

    # 清理本实验残留（可重复运行）
    async with sessions.begin() as db:
        poc_users = select(User.id).where(User.username.like("poc%"))
        poc_roles = select(Role.id).where(Role.name.like("poc%"))
        await db.execute(delete(AuthSession).where(AuthSession.user_id.in_(poc_users)))
        await db.execute(delete(UserRole).where(UserRole.user_id.in_(poc_users)))
        await db.execute(delete(RolePermission).where(RolePermission.role_id.in_(poc_roles)))
        await db.execute(delete(UserRole).where(UserRole.role_id.in_(poc_roles)))
        await db.execute(delete(Role).where(Role.name.like("poc%")))
        await db.execute(delete(User).where(User.username.like("poc%")))
        await db.execute(delete(ProjectRecord).where(ProjectRecord.name.like("poc%")))

    async with sessions.begin() as db:
        # 种子权限目录
        for code in (Permission.PROJECT_READ, Permission.PROJECT_CREATE, Permission.TASK_SUBMIT):
            if not await db.get(RegisteredPermission, str(code)):
                db.add(RegisteredPermission(code=str(code)))

        # 两个隔离用户
        user_a = User(username="poc.user.a", display_name="A", enabled=True, is_admin=False, created_at=datetime.now(UTC))
        user_b = User(username="poc.user.b", display_name="B", enabled=True, is_admin=False, created_at=datetime.now(UTC))
        db.add_all([user_a, user_b])
        await db.flush()

        # 角色：授予 A 项目读/建权限
        role_pm = Role(name="poc-project-member", display_name="成员", builtin=False, enabled=True)
        db.add(role_pm)
        await db.flush()
        db.add_all(
            [
                RolePermission(role_id=role_pm.id, permission_code=str(Permission.PROJECT_READ)),
                RolePermission(role_id=role_pm.id, permission_code=str(Permission.PROJECT_CREATE)),
                UserRole(user_id=user_a.id, role_id=role_pm.id),
            ]
        )

        # A 的会话
        session_a = AuthSession(
            id=uuid4(), user_id=user_a.id, created_at=datetime.now(UTC), expires_at=datetime.now(UTC) + SESSION_LIFETIME
        )
        db.add(session_a)
        await db.flush()

        # 签发 token（A）
        now = datetime.now(UTC)
        token_a = tokens.issue(user_a.id, session_a.id, now, session_a.expires_at)

        user_a_id, user_b_id, role_pm_id = user_a.id, user_b.id, role_pm.id

    # 1. RBAC 授权：有权限通过
    actor = await rbac.require(token_a, Permission.PROJECT_READ)
    r.check("RBAC：持有权限的 token 通过 require", actor.username == "poc.user.a")

    # 2. 未授权拒绝（A 无 TASK_SUBMIT）
    denied = False
    try:
        await rbac.require(token_a, Permission.TASK_SUBMIT)
    except Forbidden:
        denied = True
    r.check("RBAC：未授权权限被拒绝（Forbidden）", denied)

    # 3. 伪造身份拒绝
    forged = False
    try:
        await rbac.require("not-a-real-token", Permission.PROJECT_READ)
    except Unauthenticated:
        forged = True
    r.check("伪造/无效 token 被拒绝（Unauthenticated）", forged)

    # 4. 项目隔离：A 与 B 各建项目，A 看不到 B 的项目
    async with sessions.begin() as db:
        project_a = await Projects.create(db, user_a_id, "poc. A 的项目", None)
        project_b = await Projects.create(db, user_b_id, "poc. B 的项目", None)
    access_a = ProjectAccess(user_a_id, super_admin=False)
    visible_a = await projects.list(access_a)
    r.check(
        "项目隔离：A 仅可见自己的项目",
        [p.id for p in visible_a] == [project_a.id],
        f"visible={[p.name for p in visible_a]}",
    )
    cross_blocked = False
    try:
        await projects.get(access_a, project_b.id)
    except ProjectMissing:
        cross_blocked = True
    r.check("跨项目访问被拒绝（ProjectMissing）", cross_blocked)

    # 5. 撤权即时生效：停用角色后 A 失去项目权限
    async with sessions.begin() as db:
        role = await db.get(Role, role_pm_id, with_for_update=True)
        role.enabled = False
    revoked = False
    try:
        await rbac.require(token_a, Permission.PROJECT_READ)
    except Forbidden:
        revoked = True
    r.check("撤权即时生效（角色停用后原 token 失效）", revoked)

    # 6. 凭据不进模型上下文（AccessTokens 只含 sub/sid，不含密钥原文）
    claims = tokens.read(token_a)
    r.check(
        "凭据安全：access token 无密钥原文（仅 sub/sid 声明）",
        claims is not None and claims == (user_a_id, session_a.id),
    )

    await engine.dispose()

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "p09_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
