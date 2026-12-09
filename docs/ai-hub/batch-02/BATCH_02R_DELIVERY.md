# Batch 02-R — 核心 Runtime 补齐与最终验收报告

> 日期：2026-12-09 · 仅执行 Batch 02-R，未开始 Batch 03
> 验收断言合计：**56 条**（主验收 23 + 补充 6 + Cancel/SSE 15 + 完整性 12）
> 结果：**52 PASS / 4 BLOCKED / 0 FAIL**
> 勘误（Batch 03 前置审查）：本报告早期版本误写为「86 条」，系加法笔误（23+6+15+12=56）。
> 以本值为准，与 `poc/ai-hub/evidence/*_summary.json` 一致；未删除任何断言。

---

## 1. R01—R05 逐项结果

| 补验项 | 状态 | 说明 |
|---|---|---|
| R01 真实模型验收 | **BLOCKED** | DeepSeek 仍返回 **HTTP 402 Insufficient Balance**（已复核直接 API 调用）；Agno/Direct 两条路径的错误处理已验证 |
| R02 Run Cancel | **PASS** | 15 条断言全通过（排队/运行中/终态/幂等/越权/Worker 边界/审计时间） |
| R03 Stream & SSE | **PASS**（模型增量 BLOCKED） | SSE 事件回放、游标续传、终态关闭、越权拒绝全部实测；模型增量文本因 402 未验证 |
| R04 原范围完整性 | **PASS** | 12 条断言：Skill 导出、SSRF、MCP 受控注册、资源撤权、快照锁定、历史版本隔离 |
| R05 最终回归 | **PASS** | Ruff / Format / Pyright / pytest 58 / Import Linter 13 / Alembic 空库+升级+check / pip-audit |

**R01 复核证据**（不复用旧结论）：

```
POST https://api.deepseek.com/chat/completions → 402
{"error":{"message":"Insufficient Balance","type":"insufficient_balance_error"}}
```

已确认非代码问题：Agno 与 Direct 两条路径都把 402 正确判定为失败（`agent_error` / `model_error`），不会误判为成功。

---

## 2. 原 Batch 02 Task A—G 最新状态

| Task | 名称 | Batch 02 | Batch 02-R 后 |
|---|---|---|---|
| A | AI Asset & Capability | PASS | **PASS**（补 Skill 导出端点） |
| B | Resource Center | PASS | **PASS**（补 SSRF + MCP 受控注册） |
| C | Runtime Provider | PASS | **PASS**（补 `capabilities()` 能力声明 + 真实 stream 实现） |
| D | AI Runtime | PASS（模型 BLOCKED） | **PASS**（模型仍 BLOCKED） |
| E | Run Management | PASS | **PASS**（补 Cancel API） |
| F | API、权限与安全 | PASS | **PASS**（16 端点、新增 SSRF/MCP 防护） |
| G | 自动化测试与验收 | PARTIAL | **PARTIAL**（模型断言仍 BLOCKED） |

---

## 3. 主验收 23 项 + 新增断言结果

### 3.1 主验收 `gate02_e2e.py`（23 项：19 PASS / 4 BLOCKED / 0 FAIL）

| # | 断言 | 状态 |
|---|---|---|
| 1 | 六类资产统一注册 | PASS |
| 2 | 资产类型与业务编号生成（AST） | PASS |
| 3 | Agent 草稿修改生成新版本 | PASS |
| 4 | Agent 发布生成正式版本 | PASS |
| 5 | 正式版本快照不被草稿污染 | PASS |
| 6 | 模型资源凭据以 `api_key_env` 引用 | PASS |
| 7 | 未发布 Capability 禁止执行（409） | PASS |
| 8 | Capability 发布锁定资产版本与模型资源 | PASS |
| 9 | Run 提交 202 且关联 TaskRun | PASS |
| 10 | 真实模型 Agent 执行 | **BLOCKED**（402） |
| 11 | 真实模型产出符合输出契约 | **BLOCKED** |
| 12 | Run 记录 Token 用量 | **BLOCKED** |
| 13 | Run 编号与能力版本可追溯 | PASS |
| 14 | 完整链路经真实 Worker 成功 | PASS（`{'result': 42}`） |
| 15 | Direct Provider 同契约执行 | **BLOCKED**（402） |
| 16 | 两 Provider 绑定同一 Capability 版本 | PASS |
| 17 | 跨项目读取被拒绝（403） | PASS |
| 18 | 跨项目写入被拒绝（403） | PASS |
| 19 | 无 `ai:run:submit` 被拒绝（403） | PASS |
| 20 | 不可信脚本 Tool 拒绝（422） | PASS |
| 21 | 恶意 Skill 导入安全处理 | PASS |
| 22 | API 不泄漏凭据 | PASS |
| 23 | Run 列表可查询 | PASS |

### 3.2 补充 `gate02_supplement.py`（6 PASS）

HTTP Tool 真实执行 / MCP 快照锁定 / MCP 真实调用 / 两 Agent 复用同一 Skill 版本 / Skill 草稿不污染快照 / 依赖未发布拒绝发布。

### 3.3 新增 `gate02r_cancel_stream.py`（15 PASS）

| # | 断言 | 状态 |
|---|---|---|
| 1 | 排队任务取消立即生效 | PASS |
| 2 | 底层 TaskRun 同步取消 | PASS |
| 3 | 取消后 Worker 不再启动执行 | PASS |
| 4 | 重复取消幂等 | PASS |
| 5 | SSE 交付 run.started + run.completed | PASS |
| 6 | SSE 事件携带 Run ID 与递增 seq | PASS |
| 7 | SSE 结束事件含终态 | PASS |
| 8 | 持久化 Run 为事实来源 | PASS |
| 9 | 断线重连可回放 | PASS |
| 10 | `after` 游标增量续传 | PASS |
| 11 | 跨项目订阅拒绝（403） | PASS |
| 12 | 跨项目取消拒绝（403） | PASS |
| 13 | 无取消权限拒绝 | PASS |
| 14 | 运行中取消进入 cancel_requested | PASS |
| 15 | TaskRun 记录取消请求时间 | PASS |

### 3.4 新增 `gate02r_r04_completeness.py`（12 PASS）

Skill 导出往返 / Skill 路径穿越 / SSRF 拒绝元数据+回环+内网+非 HTTP / MCP 拒绝任意 command / MCP 拒绝未注册 server / 注册 server 可用 / 模型资源版本锁定 / 资源停用后执行拒绝 / 历史发布版本隔离。

---

## 4. 真实模型执行证据

| 项 | 结论 |
|---|---|
| 模型服务可达 | ✅ 网络可达，返回 402 业务错误 |
| Agno 真实调用成功 | ❌ BLOCKED |
| 结构化输出符合 Schema | ❌ BLOCKED |
| Token 实际用量 | ❌ BLOCKED（400 未产生 usage） |
| Direct Provider 真实调用 | ❌ BLOCKED |
| 模型错误不被误判成功 | ✅ **已修复并验证**：`RunStatus.error` → `agent_error` |

**关键修复**：Agno 在模型报错时把错误文本写入 `content` 且 `RunStatus=ERROR`。若不识别会被误判为成功并把错误文本当产出。已实现 `_agno_failure()` 判定，单元与真实调用双重验证（`succeeded=False, error_code=agent_error`）。

**解除方式**：DeepSeek 账户充值或替换可用凭据后执行
`cd poc/ai-hub && set -a; . /tmp/gate02r-env.sh; . .env.llm; set +a; .venv/bin/python experiments/gate02_e2e.py`（预期 23/23 PASS）。

---

## 5. Cancel API 及状态行为

`POST /api/v1/ai/runs/{run_id}/cancel?project_id=`（权限 `ai:run:cancel`）

| 当前状态 | 结果 | 底层 TaskRun |
|---|---|---|
| `queued` | → `cancelled` | `cancelled`（Worker 不再领取） |
| `running` | → `cancel_requested` | `cancel_requested` + `cancel_requested_at` |
| 终态 | 幂等返回当前状态 | 不变 |
| 跨项目/无权限 | 403 | — |
| 不存在 | 404 | — |

- 复用 VERIX `TaskRun` 取消机制，**不使用 Celery revoke 强杀**，不终止共享 Worker。
- Worker 在两个边界检查取消：执行前（不发模型/Tool）、执行后（以取消为准）。
- **限制（如实记录）**：已发出的模型请求/外部调用无法保证即时中断；取消为协作式，不承诺强杀外部副作用。

---

## 6. SSE API、事件契约及恢复限制

`GET /api/v1/ai/runs/{run_id}/events?project_id=&after=N`（权限 `ai:run:read`）

```
event: run.started
id: 1
data: {"run_id":"...","seq":1,"type":"run.started","data":{"provider":"agno"}}
...
event: stream.closed
data: {"run_id":"...","status":"succeeded"}
```

| 事件 | 持久化 | 可回放 |
|---|---|---|
| `run.started` / `run.completed` / `run.failed` / `run.cancelled` / `run.cancel_requested` | ✅ `ai_run_events` | ✅ |
| `model.delta` | ❌ 瞬时 | ❌ 不承诺 |
| `stream.closed` | ❌ 哨兵 | — |

**恢复能力**：
- `?after=N` 从 `seq > N` 续传；断线重连可回放已持久化事件（实测 seq 集合一致）。
- 终态后发送 `stream.closed` 并关闭；无事件时每 15s 心跳。
- **不重复执行**：SSE 仅读库，执行只由 Worker 完成。
- 最终结果以 `GET /runs/{id}` 持久化 `output` 为准；流式文本为未经校验的增量。
- 授权在响应头下发前完成（依赖注入），跨项目订阅返回 403 而非中断流。

---

## 7. 完整 API 清单与权限

| 方法 | 路径 | 权限 |
|---|---|---|
| POST/GET | `/api/v1/ai/assets` | ai:asset:write / read |
| GET | `/api/v1/ai/assets/{id}` | ai:asset:read |
| PUT | `/api/v1/ai/assets/{id}/draft` | ai:asset:write |
| POST | `/api/v1/ai/assets/{id}/publish` | ai:asset:write |
| GET | `/api/v1/ai/assets/{id}/versions` | ai:asset:read |
| GET | `/api/v1/ai/assets/{id}/export` | ai:asset:read |
| POST | `/api/v1/ai/assets/import-skill` | ai:asset:write |
| POST | `/api/v1/ai/capabilities` | ai:capability:publish |
| GET | `/api/v1/ai/capabilities/{id}` | ai:capability:read |
| POST | `/api/v1/ai/capabilities/{id}/publish` | ai:capability:publish |
| POST/GET | `/api/v1/ai/resources` | ai:resource:write / read |
| GET | `/api/v1/ai/resources/{id}` | ai:resource:read |
| POST/GET | `/api/v1/ai/runs` | ai:run:submit / read |
| GET | `/api/v1/ai/runs/{id}` | ai:run:read |
| POST | `/api/v1/ai/runs/{id}/cancel` | ai:run:cancel |
| GET | `/api/v1/ai/runs/{id}/events` | ai:run:read |

完整请求/响应示例见 [`API.md`](API.md)。

---

## 8. 实际测试命令及结果

```bash
cd apps/backend
../../.venv/bin/ruff check .                     # All checks passed
../../.venv/bin/ruff format --check .             # 113 files already formatted
../../.venv/bin/python -m pytest -q               # 58 passed
uv run --locked --package verix pyright           # 0 errors
uv run --locked --package verix lint-imports      # 13 contracts kept
```

```bash
# 迁移
PYTHONPATH=apps/backend/src ... alembic upgrade head     # 空库 & 现有库均 PASS
PYTHONPATH=apps/backend/src ... alembic check            # No new upgrade operations

# 依赖安全
uv run --locked --group quality pip-audit --path .venv/lib/python3.12/site-packages
# → No known vulnerabilities found

# 真实验收（隔离 PG:5433 / Redis:6380 / RabbitMQ:5673 + 真实 Worker/Beat）
cd poc/ai-hub
.venv/bin/python experiments/gate02_e2e.py            # 19 PASS / 4 BLOCKED
.venv/bin/python experiments/gate02_supplement.py     # 6 PASS
.venv/bin/python experiments/gate02r_cancel_stream.py # 15 PASS
.venv/bin/python experiments/gate02r_r04_completeness.py # 12 PASS
```

| 检查 | 结果 |
|---|---|
| Ruff lint / format | PASS |
| Pyright strict | PASS（0 errors） |
| Import Linter | PASS（13 kept） |
| pytest | PASS（58 passed） |
| Alembic 空库升级 | PASS |
| Alembic 现有库升级至 head | PASS（0013） |
| Alembic schema drift | PASS |
| pip-audit | PASS（无已知漏洞） |

---

## 9. 新增代码、依赖及数据模型变更

| 文件 | 变更 |
|---|---|
| `modules/ai_hub/api.py` | +cancel/events/export 端点 |
| `modules/ai_hub/application.py` | +MCP 快照解析、事件服务、资源校验增强 |
| `modules/ai_hub/domain.py` | +SSRF 校验（IP/域名/localhost/元数据） |
| `modules/ai_hub/mcp_registry.py` | **新增**：受控 MCP Server 注册表 |
| `modules/ai_hub/contracts.py` | +`ProviderCapabilities` |
| `modules/ai_hub/providers.py` | +`capabilities()`、真实 `stream()`、错误识别 |
| `modules/ai_hub/runtime.py` | +取消边界、事件写入、终态集合 |
| `modules/ai_hub/models.py` | +`AiRunEvent`、`RunStatus.CANCEL_REQUESTED` |
| `migrations/versions/0013_ai_run_events.py` | **新增**：`ai_run_events` 表 |
| `verix/main.py` | +cancel/SSE 处理与授权依赖 |
| `tests/test_ai_hub.py` | +SSRF/MCP/能力声明测试（58 tests） |

**依赖**：无新增（复用 `agno[openai,mcp]==3.3.2`）。
**数据模型**：新增 1 张表 `ai_run_events`（run_id, seq, type, data, created_at，唯一 `(run_id,seq)`），用于 SSE 回放；`ai_runs.status` 新增取值 `cancel_requested`（无列结构变更）。

---

## 10. 已复用基础设施

TaskRun 状态机与取消机制、Celery Worker/Beat、RabbitMQ、Redis、PostgreSQL、Identity/RBAC、Projects 项目隔离、Alembic 业务编号触发器、structlog 脱敏、FastAPI SSE（`EventSourceResponse`）、Agno 原生 Agent/Tool/MCP 执行。**未新增调度器、消息平台、认证或审计系统。**

---

## 11. 安全验证结果

| 项 | 结果 |
|---|---|
| 跨项目读取/写入/取消/订阅 | PASS（403） |
| 未授权权限（submit/cancel） | PASS（403） |
| 未发布 Capability 执行 | PASS（409） |
| 不可信脚本 Tool | PASS（422 创建拒绝 + 运行期拒绝） |
| 任意宿主机命令（MCP command/args） | **PASS（新增防护）** 422 |
| 未注册 MCP server | PASS（422） |
| SSRF（元数据/回环/内网/非 HTTP/URL 带凭据） | **PASS（新增防护）** 422 |
| 明文凭据 | PASS（422） |
| 凭据不出现在 API 响应 | PASS |
| 资源停用后执行 | PASS（拒绝） |
| Skill 路径穿越引用 | PASS（不可执行引用） |
| 模型错误误判成功 | **PASS（已修复）** |
| 宿主代理污染调用 | 已强制 `trust_env=False` |

---

## 12. 剩余阻塞及明确延期项

| 项 | 状态 | 说明 |
|---|---|---|
| 真实模型 Agent / Direct Provider 执行 | **BLOCKED** | DeepSeek 账户 402；代码与错误处理已验证 |
| 模型增量文本流（`model.delta`） | **BLOCKED** | 依赖模型；SSE 传输与持久化事件已实测 |
| 真实 Workflow 执行 | **BLOCKED** | 依赖模型（代码已实现） |
| Resume / Checkpoint 恢复 | **DEFERRED** | 本批次明确允许延期 |
| Run 事件超过 500 条截断 | 已知限制 | 仅保留前 500 条，生命周期事件优先 |
| DNS rebinding SSRF 绕过 | 已知限制 | 校验时解析 + 别名黑名单；执行期未二次绑定校验 |
| AI Builder / 业务集成 / 前端 / OpenSandbox / 第三方 AI | **DEFERRED** | 后续批次 |

---

## 13. Git 工作区状态

- 分支 `dev`，HEAD `0e89b4f`（**未变**）
- 已修改：`main.py`(+341)、`permissions.py`、`workers/runtime.py`、`migrations/env.py`、`pyproject.toml`、`uv.lock`、`tests/test_api.py`
- 新增：`modules/ai_hub/`（12 文件）、`workers/ai_tasks.py`、`0012_ai_hub.py`、`0013_ai_run_events.py`、`tests/test_ai_hub.py`、`docs/ai-hub/`、`poc/`
- **未提交、未推送、未部署**；verix-dev 未被修改或破坏

---

## 14. Gate 02 最终结论

**Gate 02：NOT PASSED**

| 闭环要素 | 状态 |
|---|---|
| 创建资产 → 配置 Tool → 创建 Agent → 复用 Skill → 发布 Capability → 正式执行 → 获取结构化产出及 Run 记录 | **PASS**（以原生 Tool/HTTP Tool/MCP Tool 真实闭环） |
| 正式版本稳定（草稿隔离、依赖锁定、历史快照） | PASS |
| Provider 可替换（契约 + 能力声明 + 同版本绑定） | PASS；真实双跑 BLOCKED |
| 真实异步任务执行（Worker/恢复/超时） | PASS |
| **Run 取消** | **PASS（本批次补齐）** |
| **SSE 流式交付** | **PASS（本批次补齐）** |
| 权限及项目隔离 | PASS |
| 不可信代码/任意宿主机命令禁止 | PASS |
| 未重复建设成熟基础设施 | PASS |
| 原有 VERIX 测试通过 | PASS（58/58） |

**未通过原因**：Gate 02 要求「真实模型 → 正式执行 → 结构化产出」与「流式接收模型增量」，而 DeepSeek 账户 **402 余额不足**导致模型驱动路径无法真实验收。按验收纪律不得以机制验证或 Mock 替代。

**解除条件**：充值或提供可用模型凭据 → 重跑 `gate02_e2e.py`（预期 23/23）→ 即可 Gate 02 PASS。

除模型外，本批次要求的 **Cancel API** 与 **SSE 流式交付** 均已真实实现并通过 15 条集成断言，**无剩余功能缺口**。