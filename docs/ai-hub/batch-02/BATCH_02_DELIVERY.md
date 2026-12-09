# Batch 02 — Core Foundation & Runtime 交付报告

> 日期：2026-12-09 · 正式后端开发 + 真实验收
> **Overall: PARTIAL**（19 PASS / 4 BLOCKED / 0 FAIL；补充验证 6 PASS）
> **Gate 02: NOT PASSED**（4 项模型相关断言因外部账户余额不足 BLOCKED）

---

## 1. Task A—G 逐项结果

| Task | 范围 | 状态 | 证据 |
|---|---|---|---|
| A | AI Asset & Capability（六类资产、草稿/发布、依赖锁定、Skill 导入导出、Capability Schema、指定版本执行） | **PASS** | gate02 9 项 + supplement 4 项 |
| B | Resource Center（模型/HTTP/MCP/Secret 引用/执行配置） | **PASS** | 模型资源、HTTP 连接、MCP 连接均实测 |
| C | Runtime Provider（Execute/Inspect/Stream/Cancel 契约 + Agno/Direct 两实现） | **PASS**（Stream 未实现，声明不支持） | 两 Provider 同契约、同版本绑定 |
| D | AI Runtime（Direct/Agent/Tool/Workflow、Skill 加载、Tool 权限、HTTP/MCP/原生 Tool、结构化输出） | **PASS**（模型执行 BLOCKED） | HTTP/MCP/原生 Tool 真实执行 PASS |
| E | Run Management（复用 Tasks/Celery、状态/取消/超时/幂等/事件/产物引用） | **PASS** | 真实 Worker 全链路 |
| F | API、权限与安全 | **PASS** | 13 端点、RBAC、项目隔离、凭据脱敏、脚本拒绝 |
| G | 自动化测试与真实验收 | **PARTIAL** | 55 pytest + 29 真实验收断言（4 BLOCKED） |

---

## 2. Gate 02 端到端验证结果

**主验证 `gate02_e2e.py`：23 条断言 → 19 PASS / 4 BLOCKED / 0 FAIL**

| # | 断言 | 状态 |
|---|---|---|
| 1 | 六类资产统一注册（agent/skill/tool/workflow/prompt/knowledge_base） | PASS |
| 2 | 资产类型与业务编号生成（AST-xxxxxx） | PASS |
| 3 | Agent 草稿修改生成新版本 | PASS |
| 4 | Agent 发布生成正式版本 | PASS |
| 5 | 正式版本快照不被后续草稿污染 | PASS |
| 6 | 模型资源配置（`api_key_env` 引用，无明文密钥） | PASS |
| 7 | 未发布 Capability 禁止正式执行（409） | PASS |
| 8 | Capability 发布锁定资产版本与模型资源 | PASS |
| 9 | Run 提交返回 202 且关联 TaskRun | PASS |
| 10 | 真实模型 Agent 执行成功（Agno Provider） | **BLOCKED** |
| 11 | 真实模型产出符合 Capability 输出契约 | **BLOCKED** |
| 12 | Run 记录 Token 用量与耗时 | **BLOCKED** |
| 13 | Run 业务编号与能力版本可追溯 | PASS |
| 14 | **完整链路（资产→Capability→发布→异步执行→结构化产出）经真实 Worker 成功** | **PASS**（原生 Tool，`{'result': 42}`） |
| 15 | Direct LLM Provider 同契约执行 | **BLOCKED** |
| 16 | 两个 Provider 绑定同一 Capability 版本 | PASS |
| 17 | 跨项目读取被拒绝（403） | PASS |
| 18 | 跨项目写入被拒绝（403） | PASS |
| 19 | 无 `ai:run:submit` 权限被拒绝（403） | PASS |
| 20 | 不可信脚本 Tool 被拒绝创建（422） | PASS |
| 21 | 恶意 Skill 导入安全处理 | PASS |
| 22 | API 响应不泄漏模型凭据 | PASS |
| 23 | Run 列表可查询 | PASS |

**补充验证 `gate02_supplement.py`：6 条断言 → 6 PASS**

| # | 断言 | 状态 |
|---|---|---|
| 1 | 配置驱动 HTTP Tool 经真实 Worker 执行，返回 `{'sum': 42}` | PASS |
| 2 | MCP 连接在 Capability 发布快照中被锁定 | PASS |
| 3 | 内部 MCP Tool 经真实 stdio 协议调用，返回 `{'result': 42}` | PASS |
| 4 | 两个 Agent 复用同一 Skill 版本（快照均锁定 v2） | PASS |
| 5 | Skill 草稿修改不污染已发布快照 | PASS |
| 6 | 依赖未发布时 Capability 发布被拒绝（422） | PASS |

### BLOCKED 的具体原因（外部，非代码缺陷）

DeepSeek 账户 **Insufficient Balance（HTTP 402）**：

```
POST https://api.deepseek.com/chat/completions → 402
{"error":{"message":"Insufficient Balance", "type":"insufficient_balance_error"}}
```

Batch 01-R 的 R01/R02/R06/R07 曾以同一配置真实通过；本次账户余额耗尽导致模型调用失败。**解除条件：为 DeepSeek 账户充值或提供可用模型凭据后重跑**：

```bash
cd poc/ai-hub && set -a; . /tmp/gate02-env.sh; . .env.llm; set +a
.venv/bin/python experiments/gate02_e2e.py        # 期望 23/23 PASS
```

---

## 3. 实际架构与数据模型

见 [`DESIGN.md`](DESIGN.md)。要点：

- **版本事实来源统一在 VERIX**（`ai_assets` / `ai_asset_versions` / `ai_capabilities` / `ai_capability_versions`），Agno 仅作执行引擎，避免了双重版本管理。
- **发布快照不可变**：Capability 发布时锁定资产版本 + 依赖（Skill/Tool）版本 + 模型资源 + MCP 连接配置。
- **Run 复用 VERIX TaskRun**：`ai_runs(task_run_id)` 关联，状态机、队列、恢复全部复用。

### 数据表（6 张，均新增）

| 表 | 必要性 |
|---|---|
| `ai_assets` | 六类资产统一元数据（避免六套表） |
| `ai_asset_versions` | 草稿/发布快照，支撑版本锁定 |
| `ai_capabilities` | 稳定调用契约 |
| `ai_capability_versions` | 发布快照（锁定依赖） |
| `ai_resources` | 模型/连接/凭据引用 |
| `ai_runs` | AI Run 标识与结果 |

迁移：`0012_ai_hub.py`（空库→head 通过；`alembic check` 无漂移；含 4 个业务编号 Sequence + 9 个权限点）。

---

## 4. API 清单

| 方法 | 路径 | 权限 |
|---|---|---|
| POST | `/api/v1/ai/assets` | ai:asset:write |
| GET | `/api/v1/ai/assets` | ai:asset:read |
| GET | `/api/v1/ai/assets/{asset_id}` | ai:asset:read |
| PUT | `/api/v1/ai/assets/{asset_id}/draft` | ai:asset:write |
| POST | `/api/v1/ai/assets/{asset_id}/publish` | ai:asset:write |
| GET | `/api/v1/ai/assets/{asset_id}/versions` | ai:asset:read |
| POST | `/api/v1/ai/assets/import-skill` | ai:asset:write |
| POST | `/api/v1/ai/capabilities` | ai:capability:publish |
| GET | `/api/v1/ai/capabilities/{capability_id}` | ai:capability:read |
| POST | `/api/v1/ai/capabilities/{capability_id}/publish` | ai:capability:publish |
| POST | `/api/v1/ai/resources` | ai:resource:write |
| GET | `/api/v1/ai/resources` | ai:resource:read |
| GET | `/api/v1/ai/resources/{resource_id}` | ai:resource:read |
| POST | `/api/v1/ai/runs` | ai:run:submit |
| GET | `/api/v1/ai/runs` | ai:run:read |
| GET | `/api/v1/ai/runs/{run_id}` | ai:run:read |

调用示例（发布 + 执行）：

```bash
# 1. 创建 Agent 资产
curl -X POST $VERIX/api/v1/ai/assets -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{
  "project_id":"<uuid>","type":"agent","name":"case-agent",
  "config":{"instructions":"输出 JSON 测试用例","tools":[]}}'

# 2. 发布资产（生成 published 版本）
curl -X POST $VERIX/api/v1/ai/assets/<asset_id>/publish?project_id=<uuid> \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{}'

# 3. 创建 Capability 并发布（锁定模型资源）
curl -X POST $VERIX/api/v1/ai/capabilities -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{
  "project_id":"<uuid>","name":"case-generate","execution_type":"agent",
  "asset_id":"<asset_id>","input_schema":{},"output_schema":{}}'

curl -X POST $VERIX/api/v1/ai/capabilities/<cap_id>/publish?project_id=<uuid> \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"model_resource_id":"<resource_id>"}'

# 4. 提交执行（202，异步）
curl -X POST $VERIX/api/v1/ai/runs -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{
  "project_id":"<uuid>","capability_id":"<cap_id>","provider":"agno",
  "input":{"requirement":"登录功能"}}'

# 5. 查询结果
curl "$VERIX/api/v1/ai/runs/<run_id>?project_id=<uuid>" -H "Authorization: Bearer $TOKEN"
```

---

## 5. 新增依赖与锁定

| 依赖 | 版本 | 用途 | 必要性 |
|---|---|---|---|
| `agno[openai,mcp]` | **3.3.2** | Agent/Workflow/Tool/MCP 执行 | Batch 01 已验证的主框架 |
| `openai`（agno extra） | 3.66.0 | 模型调用 + Direct Provider | 模型协议客户端 |
| `mcp` / `fastmcp`（agno extra） | 2.3.0 / 4.2.7 | 内部 MCP Client | Task D 要求内部 MCP Tool |

**未引入**：`agno[os]`（AgentOS 独立服务，重复认证/DB/任务）、LiteLLM、LangChain、LangGraph、Langfuse、Phoenix、OpenSandbox。

`uv.lock` 已更新；`agno` 固定 3.3.2，其余传递依赖由 uv 锁定。

---

## 6. 复用情况

| 复用对象 | 方式 |
|---|---|
| FastAPI 路由/错误契约/中间件 | 直接复用（`handle_http_error` 统一错误码） |
| Identity / RBAC | `Rbac.require` / `Rbac.mutation`，新增 9 权限点 |
| Projects | `ProjectAccess` + `ProjectRecord.owner_id` 项目隔离 |
| Tasks / Celery / RabbitMQ / Redis | `TaskRun` 状态机 + `ai.execute` 注册任务，零新调度 |
| Audit | 复用请求级审计中间件（已覆盖 `/ai` 路径） |
| structlog 脱敏 | 复用 `redact_fields` |
| Alembic | 新增 0012 迁移，复用业务编号触发器 |
| 模块边界 | 新增 Import Linter 契约「AI Hub implementation is private」 |

---

## 7. 新增及修改文件

| 文件 | 类型 | 行数 |
|---|---|---|
| `apps/backend/src/verix/modules/ai_hub/` | 新增 11 文件 | 2 233 |
| `apps/backend/src/verix/workers/ai_tasks.py` | 新增 | 53 |
| `apps/backend/migrations/versions/0012_ai_hub.py` | 新增 | 247 |
| `apps/backend/tests/test_ai_hub.py` | 新增 | 274 |
| `apps/backend/src/verix/main.py` | 修改 | +191 |
| `apps/backend/src/verix/modules/identity/permissions.py` | 修改 | +36 |
| `apps/backend/migrations/env.py` | 修改 | +3 |
| `apps/backend/src/verix/workers/runtime.py` | 修改 | +4 |
| `apps/backend/tests/test_api.py` | 修改 | +14（OpenAPI 契约同步新增端点） |
| `apps/backend/pyproject.toml` | 修改 | +1 依赖 + 1 import-linter 契约 |
| `uv.lock` | 修改 | 锁定新依赖 |
| `docs/ai-hub/batch-02/DESIGN.md`、`BATCH_02_DELIVERY.md` | 新增 | — |

**生产业务代码零删除、零破坏性修改。**

---

## 8. 测试命令与结果

```bash
cd apps/backend
../../.venv/bin/ruff check .                       # All checks passed
../../.venv/bin/ruff format --check .               # 111 files already formatted
../../.venv/bin/python -m pytest -q                 # 55 passed
uv run --locked --package verix pyright             # 0 errors
uv run --locked --package verix lint-imports        # 13 contracts kept
```

| 检查 | 结果 |
|---|---|
| Ruff lint / format | **PASS** |
| Pyright strict | **PASS**（0 errors） |
| Import Linter | **PASS**（13 kept, 0 broken） |
| pytest | **PASS**（55 passed = 原有 37 + 新增 18） |
| Alembic 空库→head | **PASS**（22 表） |
| Alembic schema drift | **PASS**（No new upgrade operations） |
| pip-audit（生产依赖） | **PASS**（No known vulnerabilities） |

### 真实验收（需基础设施）

```bash
# 隔离环境：PostgreSQL 5433 / Redis 6380 / RabbitMQ 5673
docker start verix-poc-pg verix-poc-mq verix-poc-redis
PYTHONPATH=apps/backend/src ... .venv/bin/alembic -c apps/backend/alembic.ini upgrade head

# 真实 Worker + Beat
celery --app=verix.workers.celery_app:app worker --pool=solo --queues=maintenance,health
celery --app=verix.workers.celery_app:app beat

# 验收脚本
cd poc/ai-hub
.venv/bin/python experiments/gate02_e2e.py          # 19 PASS / 4 BLOCKED / 0 FAIL
.venv/bin/python experiments/gate02_supplement.py   # 6 PASS
```

---

## 9. 真实模型 / Tool / Workflow 运行证据

| 能力 | 证据 | 状态 |
|---|---|---|
| HTTP Tool 真实执行 | `gate02_supplement` #1，输出 `{'sum': 42}` | PASS |
| 内部 MCP Tool（stdio 协议） | `gate02_supplement` #3，输出 `{'result': 42}` | PASS |
| 原生 Tool（受控注册） | `gate02_e2e` #14，输出 `{'result': 42}` | PASS |
| 真实 Celery Worker 执行 | Worker 日志 + `TaskRun` succeeded | PASS |
| 真实模型 Agent 执行 | — | **BLOCKED**（402） |
| 真实 Workflow 执行 | 代码已实现，依赖模型 | **BLOCKED**（未执行） |
| 真实模型结构化输出 | — | **BLOCKED** |
| Token/耗时观测 | 耗时已记录（~800ms），Token 为 0（无成功调用） | **BLOCKED** |

---

## 10. Provider 替换证据

| 证据 | 状态 |
|---|---|
| 两个 Provider 实现同一 `RuntimeProvider` 协议 | PASS（`test_providers_share_execution_contract`） |
| `execute_capability` 式按名切换（`provider` 字段） | PASS（API 接受 agno/direct，未知 Provider → 422） |
| 同一 Capability 版本被两 Provider 绑定 | PASS（gate02 #16） |
| 业务侧不依赖 Agno 类型 | PASS（`contracts.py` 无 Agno 导入；Import Linter 保护） |
| 两 Provider 均真实执行成功 | **BLOCKED**（Direct 返回 `model_error`，Agno 返回 `agent_error`，均因 402） |
| 复杂 Agent/Workflow/Checkpoint 无损迁移 | 不承诺（已在文档声明） |

---

## 11. 安全及权限验证

| 项 | 结果 |
|---|---|
| 跨项目读取拒绝 | PASS（403） |
| 跨项目写入拒绝 | PASS（403） |
| 无权限用户提交 Run 拒绝 | PASS（403） |
| 未发布 Capability 执行拒绝 | PASS（409） |
| 不可信脚本 Tool 拒绝 | PASS（422，创建即拒 + 运行期再拒） |
| Skill 路径穿越 | PASS（`safe_skill_path` 拒绝 `../`、绝对路径、分隔符） |
| 凭据明文拒绝 | PASS（`api_key` in config → 422） |
| 凭据不出现在 API 响应 | PASS |
| 模型调用绕过宿主代理 | 已实现（`trust_env=False`），防止代理绕过 |
| MCP 未授权连接 | PASS（发布快照未含 → `mcp_not_authorized`） |
| 依赖未发布阻止发布 | PASS（422） |

**安全缺陷修复记录**：Agno 在模型报错时把错误文本放入 `content` 且 `RunStatus=ERROR`；初版实现会误判为成功并把错误文本当产出。已修复为识别 `RunStatus`/`error_cause` 并映射为 `agent_error`（有回归断言）。

---

## 12. 未完成事项与延期范围

| 项 | 状态 | 说明 |
|---|---|---|
| 真实模型执行 / 结构化输出 / Token 观测 | **BLOCKED** | DeepSeek 账户余额不足（402）；代码路径与错误处理已验证 |
| Workflow 真实执行 | **BLOCKED** | 依赖模型 |
| Streaming（SSE） | **DEFERRED** | 契约声明 `NotImplementedError`；Task 允许「Resume 或明确声明不支持」 |
| Resume | **DEFERRED** | 同上，未实现，明确不支持 |
| Run 取消 API | **NOT IMPLEMENTED** | `ai:run:cancel` 权限已注册，端点未实现；取消可经 `/tasks/{id}/cancel` 复用 TaskRun 机制 |
| AI Builder 对话式产品模块 | DEFERRED | Batch 03 |
| 业务模块集成（BIZ-01） | DEFERRED | Batch 04 |
| OpenSandbox / 不可信代码执行 | DEFERRED | 保持 PARTIAL，独立验收 |
| 高级评测与观测平台 | DEFERRED | Batch 05 |

---

## 13. Gate 02 结论

| 闭环要素 | 状态 |
|---|---|
| 创建 AI 资产 → 配置 Tool → 创建 Agent → 复用 Skill → 发布 Capability → 正式执行 → 获取结构化产出及 Run 记录 | **PASS**（以原生 Tool 闭环证明；模型路径 BLOCKED） |
| 正式版本稳定（草稿不污染、依赖锁定） | PASS |
| Provider 可替换（契约层） | PASS；真实双跑 BLOCKED |
| 真实异步任务执行 | PASS |
| 权限及项目隔离 | PASS |
| 不可信代码执行被禁止 | PASS |
| 未重复建设成熟基础设施 | PASS（零新调度/认证/审计） |
| 原有 VERIX 测试通过 | PASS（55/55） |

**Gate 02：NOT PASSED**

原因：Gate 02 明确要求「通过真实 API 和 Runtime 验证……→ **正式执行** → 获取**结构化产出**及 Run 记录」，其中模型驱动的正式执行因外部账户余额不足未能完成。按验收纪律，不得以机制验证或 Mock 替代，故不标记 PASS。

**解除条件**：为 DeepSeek 账户充值或提供可用模型凭据，重跑 `gate02_e2e.py`，预期 23/23 PASS，届时 Gate 02 方可 PASS。

---

## 14. Git 状态

- 分支 `dev`，HEAD `0e89b4f`（未变，**未提交**）
- 已修改：`main.py`、`permissions.py`、`workers/runtime.py`、`migrations/env.py`、`pyproject.toml`、`uv.lock`、`tests/test_api.py`
- 新增：`modules/ai_hub/`（11 文件）、`workers/ai_tasks.py`、`migrations/versions/0012_ai_hub.py`、`tests/test_ai_hub.py`、`docs/ai-hub/batch-02/`、`poc/`
- 未跟踪：`docs/ai-hub/`、`poc/`
- **未提交、未推送、未部署**

---

## 15. Batch 03 最小开发建议（未执行）

1. **前置**：先解除 Gate 02 模型阻塞（充值/换凭据），重跑验收至 23/23。
2. AI Builder 后端：系统 Agent + 受控 Tool（`search_assets` / `create_asset_draft` / `update_asset_draft` / `validate_asset` / `prepare_release`），复用 Batch 02 的资产服务与 Capability 快照机制。
3. Builder 只能在授权工作区操作草稿，不能发布、不能改权限、不能读凭据（复用现有边界）。
4. 补齐 Run 取消端点与 SSE 流式（若 Batch 03 需要 Playground）。
5. 不新增调度/认证/评测平台；继续复用 TaskRun 与 Agno 原生执行。