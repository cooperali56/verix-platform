# Batch 01 — Repository Audit（仓库审查）

> 日期：2026-12-09 · 只读盘点 + 隔离 PoC，未修改生产代码

## 1. Git 状态

| 项 | 值 |
|---|---|
| 分支 | `dev` |
| 初始 HEAD | `0e89b4f69c17cff94f7c0bbf1ae030a8916e0c64` |
| 初始工作区 | 干净，仅未跟踪 `docs/ai-hub/`（本任务输入文档） |
| 最终 HEAD | 同上（未提交） |
| 提交/推送/部署 | 否 |

## 2. 后端技术栈（真实路径核对）

| 类别 | 选型 | 证据 |
|---|---|---|
| 语言 | Python 3.12.16 | `.python-version`、根 `.venv/bin/python --version` |
| 依赖管理 | uv 0.13.10 + uv.lock | `pyproject.toml`、`uv.lock` |
| Web/ASGI | FastAPI 0.165.0 + Uvicorn 0.55.0 | `apps/backend/pyproject.toml` |
| ORM/校验/迁移 | SQLAlchemy 2.0.58 (async) + Pydantic 2.14.4 + Alembic 1.20.1 | 同上 |
| 数据库 | PostgreSQL 18.7（psycopg 3.3.9，异步） | `compose.yaml`、`verix/infrastructure/database.py` |
| 缓存/消息 | Redis 8.2 + RabbitMQ 4.4 | `compose.yaml`、`verix/infrastructure/resources.py` |
| 异步任务 | Celery 5.7 + Celery Beat（DatabaseScheduler） | `verix/workers/celery_app.py` |
| HTTP 客户端 | httpx 0.28.1（`trust_env=False`） | `verix/infrastructure/resources.py` |
| 认证 | PyJWT（HS256）+ pwdlib/Argon2id | `verix/modules/identity/tokens.py`、`credentials.py` |
| 日志 | structlog 26.1 | `verix/core/logging.py` |
| 检查/测试 | Ruff 0.17.6 · Pyright strict · Import Linter · pytest 9.2 + pytest-asyncio + pytest-cov | `apps/backend/pyproject.toml` |

## 3. 现有模块盘点

| 模块 | 职责 | 关键路径 |
|---|---|---|
| identity | 用户/会话/JWT/RBAC/凭据/限流 | `verix/modules/identity/{tokens,rbac,authorization,application,permissions}.py` |
| projects | 项目 owner 隔离 | `verix/modules/projects/{application,contracts,models}.py` |
| tasks | 异步任务状态机（TaskRun/TaskAttempt） | `verix/modules/tasks/{models,registry,api}.py` |
| audit | 审计事件 | `verix/modules/audit/*` |
| system | 配置/健康检查 | `verix/modules/system/*` |
| 组装 | 模块清单 + 依赖注入 | `verix/main.py`、`verix/module_manifest.py` |

### 关键架构事实（对 AI Hub 的影响）

1. **后端是 Python** → Agno（Python）可进程内嵌入，无需 AgentOS 独立服务或跨语言。
2. **RBAC**：`Rbac.require(token, Permission)` / `mutation(token, Permission)` 返回 `Principal`（id/username/access/session_id）；权限目录在 `Permission(StrEnum)`。
3. **项目隔离**：`ProjectAccess(actor_id, super_admin)`，非 super_admin 只见 `owner_id == actor_id`（`Projects._visible`）。
4. **异步任务**：`TaskRun` 状态机（queued/running/cancel_requested/succeeded/failed/cancelled/timed_out）+ 幂等键唯一约束 + lease/heartbeat + `_recover` 恢复（`verix/workers/runtime.py`）。
5. **认证上下文**：JWT access token 仅含 `sub`(user_id)/`sid`(session_id)，身份来自可信会话（`Identity.current_user` 校验 enabled/未撤销/未过期）。
6. **基础设施注入**：`Resources(engine, sessions, redis, broker, http)` 由组装层注入，业务模块不直接 new 连接。

## 4. 业务服务存在性（BIZ-01 前置）

| 服务 | 是否存在 | 说明 |
|---|---|---|
| 测试用例管理 | ❌ 不存在 | 无 testcase/用例 相关模块 |
| 需求管理 | ❌ 不存在 | 无 requirement 相关模块 |
| API 测试执行 | ❌ 不存在 | 无 execution/测试执行 相关模块 |
| 用户/权限/项目/审计/任务 | ✅ 存在 | identity/projects/audit/tasks |

**结论**：BIZ-01（真实业务服务接入）BLOCKED——当前无测试领域业务模块，无法调用真实只读业务服务。对 Batch 04 的影响：需先建业务模块或仅做契约级验证。

## 5. 测试基线（实际执行）

```
cd apps/backend && ../../.venv/bin/python -m pytest -q
# → 37 passed in 1.42s
```

现有测试为单元 + 无 DB 的 API 层测试（conftest 用 `postgres.invalid` 等假 host，不连真实 DB）。真实 PostgreSQL/Redis/RabbitMQ 集成测试当前缺位（Batch 01 已用隔离 PostgreSQL 补跑 P07/P09）。

## 6. 复用清单（最小 PoC 依赖）

| 复用对象 | 用途 |
|---|---|
| identity（RBAC + JWT） | P09 权限验证，AI Hub 授权 |
| projects（owner 隔离） | P09 跨项目隔离，AI Hub 项目作用域 |
| tasks（TaskRun 状态机） | P07 异步可靠执行 |
| audit | 审计与业务溯源 |
| httpx（trust_env=False） | HTTP Tool / Direct LLM 客户端 |
| PostgreSQL（隔离测试库） | 组件持久化 + 状态机验证 |

## 7. PoC 隔离方案

- 独立虚拟环境 `poc/ai-hub/.venv`（不污染根 `.venv`）。
- 独立 SQLite（Agno 组件持久化）+ 独立测试 PostgreSQL 容器 `verix-poc-pg`（127.0.0.1:5433，独立数据卷，不触碰 verix-dev）。
- OpenSandbox server 独立端口 8082（已停止）。
- 未修改任何生产/业务代码；未 commit/push/deploy。
