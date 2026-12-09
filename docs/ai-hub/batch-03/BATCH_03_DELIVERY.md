# Batch 03 — AI Builder 交付报告

> 日期：2026-12-09 · 仅执行 Batch 03 后端，未开发前端，未开始 Batch 04
> **Batch 03 验收：43 项断言 → 43 PASS / 0 BLOCKED / 0 FAIL**
> **Batch 02 回归：82 项断言全部 PASS（无回归）**
> **Gate 03：PASS**

---

## 1. Task A—J 逐项状态

| Task | 范围 | 状态 | 证据 |
|---|---|---|---|
| A | Builder 系统 Agent（自然语言、搜索、生成、草稿、校验、调试、有限修正、发布准备） | **PASS** | E2E-01/02/04 |
| B | Builder Tools（查询/构建/验证/发布准备 14 个受控工具） | **PASS** | E2E-01/03 + 单测 |
| C | Workspace 与会话（多轮、历史、重命名、归档、资产关联、恢复） | **PASS** | E2E-02/06 |
| D | 资产搜索、复用与上下文分层 | **PASS** | E2E-01（复用既有 Skill，未重复创建） |
| E | Draft 与变更管理（草稿优先、版本、并发冲突、计划失效） | **PASS** | E2E-02/05 |
| F | 调试与自动修正（真实执行、真实错误、有限次数） | **PASS** | E2E-04 |
| G | 发布准备（计划、依赖快照、门禁检查、不自动发布） | **PASS** | E2E-01 |
| H | Builder API 与 SSE（8 端点、事件契约、取消） | **PASS** | E2E-01/05/06 |
| I | 安全治理（身份继承、越权、凭据、发布边界、取消） | **PASS** | E2E-05（12 项） |
| J | 真实验收（E2E-01…06） | **PASS** | 43 项断言 |

---

## 2. Builder 实际架构

```
/api/v1/ai/builder/*  (builder_api.py, 8 端点)
        │
        ▼
builder.py  —— 系统 Agent 编排
   • BUILDER_SYSTEM_INSTRUCTIONS（代码常量，用户不可改）
   • 模型：项目 builder-model 资源 > VERIX_BUILDER_* 环境变量 > 平台 LLM_*
   • 预算：tool_call_limit=24 / 墙钟 240s / 草稿写入 40 / 调试 3
        │
        ▼
builder_tools.py  —— 14 个受控 Tool（唯一写入通道）
   • 同步 Tool → run_coroutine_threadsafe → 主事件循环 → 领域服务
   • 闭包绑定 BuilderContext（actor/project/workspace），模型无法伪造
        │
        ▼
既有能力：AssetService / CapabilityService / ResourceService /
          Runtime / TaskRun / ai_run_events / RBAC / Audit
```

**未新增**：Agent Engine、微服务、队列、事件协议、发布通道、第二套 Run 表。

### 为什么用「同步 Tool + 主循环回调」

实测 Agno 同步 `agent.run()` 不接受异步 Tool（报 `'bool' object is not callable`），
而领域服务是异步的。Builder 的 Agent 调用运行在 `asyncio.to_thread`，主循环空闲，
同步 Tool 用 `run_coroutine_threadsafe(...).result(timeout=120)` 回调主循环，**既保持
Tool 同步语义又不自锁**，也不需要跨线程另建事件循环或数据库连接。

---

## 3. 系统 Agent 配置与模型资源策略

| 项 | 值 |
|---|---|
| Agent 名称 | `verix-ai-builder`（内置系统 Agent，非资产） |
| 指令来源 | `builder.py: BUILDER_SYSTEM_INSTRUCTIONS`（代码常量） |
| Tool 面 | 14 个，代码注册；用户无法增删 |
| 模型解析 | ① 项目 `model_provider` 资源（名 `builder-model`，启用）② `VERIX_BUILDER_MODEL` / `VERIX_BUILDER_BASE_URL` / `VERIX_BUILDER_API_KEY_ENV` ③ 平台 `LLM_*` |
| 凭据 | 仅环境变量名引用，资产与 API 均无明文 |
| 预算 | Tool 调用 24 次、墙钟 240s、草稿写入 40 次、调试 3 次 |
| 递归防护 | Builder 不在自身 Tool 面内；无法调用自身；草稿预算限制自我复制 |

**Builder 模型与被创建 Agent 模型解耦**：被创建资产的模型通过 Capability 发布时的
`model_resource_id` 指定，与 Builder 自身模型无耦合。

---

## 4. Builder Tools 清单与权限边界

| 分类 | 工具 | 权限边界 |
|---|---|---|
| 查询 | `search_assets` | 仅当前项目 |
| 查询 | `get_asset` | 只读 |
| 查询 | `list_resources` | 仅元数据，无凭据 |
| 查询 | `get_dependencies` | 正向 + 反向引用 |
| 查询 | `list_workspace_assets` | 当前工作集合 |
| 构建 | `create_asset_draft` | 白名单校验，脚本类型拒绝 |
| 构建 | `update_asset_draft` | 乐观并发 `expected_version` |
| 构建 | `clone_asset` | 复制为新草稿 |
| 构建 | `edit_skill_file` | `safe_skill_path` |
| 构建 | `create_capability_draft` | 执行类型受限，不发布 |
| 验证 | `validate_asset` | 配置 + 依赖发布状态 |
| 调试 | `debug_run` | ≤3 次，内联执行 |
| 调试 | `get_run` | 真实状态 |
| 发布准备 | `prepare_release` | 仅生成计划 |

**不存在**：`publish_*`、`cancel_run`、资源写入、任意 SQL/命令、脚本执行。

---

## 5. Workspace 与 Session 数据模型

| 表 | 关键字段 | 必要性 |
|---|---|---|
| `ai_builder_workspaces` | id, business_number(WSP), project_id, owner_id, name, status, state | 工作空间锚点与权限边界 |
| `ai_builder_workspace_assets` | workspace_id, asset_id, role | 恢复"当前在改哪些资产" |
| `ai_builder_messages` | workspace_id, role, content, builder_run_id, metadata | 多轮会话持久化 |
| `ai_builder_runs` | id, business_number(ABR), status, request, summary, usage, task_run_id, debug_run_ids | Builder Run 独立标识 |
| `ai_builder_plans` | id, business_number(ABP), capability_id, status, plan, fingerprint | 发布计划快照 |
| `ai_run_events.builder_run_id`（扩展） | builder_run_id | 复用同一事件协议 |

**事实来源划分**：

| 对象 | 事实来源 | 不重复持久化 |
|---|---|---|
| 资产/版本 | `ai_assets` / `ai_asset_versions` | Builder 不另存资产 |
| Builder Run 状态 | `ai_builder_runs` | TaskRun 仅调度 |
| Debug Run | `ai_runs`（独立 ID/状态） | 由 `debug_run_ids` 关联 |
| 事件 | `ai_run_events` | 按 run_id / builder_run_id 二选一（CHECK 约束） |
| 会话上下文 | `ai_builder_messages` | **不使用** Agno Session，避免双写 |

---

## 6. 新增数据库表及必要性

迁移 `0015_ai_builder` 新增 5 表 + 1 表扩展 + 1 权限 + 3 业务编号序列（WSP/ABR/ABP）。

必要性说明：
- **不允许把会话状态塞进瞬时消息或进程内存**：刷新/重连必须能恢复资产集合与运行状态。
- **不允许复用 ai_runs 承载 Builder Run**：Builder Run 与 Asset Run 语义不同（前者是构建会话，
  后者是资产执行），混用会破坏状态机与权限判断，也难以建立父子关联。
- **计划必须可审计、可失效**：需要独立记录 fingerprint 与 stale 状态。

未新增：无第二个事件表、无第二个 Run 状态机、无消息队列。

---

## 7. 实际 API 清单

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/v1/ai/builder/workspaces` | 创建工作空间 |
| GET | `/api/v1/ai/builder/workspaces` | 列表 |
| GET | `/api/v1/ai/builder/workspaces/{id}` | 详情（资产+消息+计划，用于恢复） |
| PATCH | `/api/v1/ai/builder/workspaces/{id}` | 重命名/归档 |
| GET | `/api/v1/ai/builder/workspaces/{id}/messages` | 会话历史 |
| POST | `/api/v1/ai/builder/workspaces/{id}/messages` | 提交构建请求（202） |
| GET | `/api/v1/ai/builder/workspaces/{id}/assets` | 工作资产集合 |
| GET | `/api/v1/ai/builder/workspaces/{id}/plans` | 发布计划 |
| GET | `/api/v1/ai/builder/runs/{id}` | Builder Run 详情 |
| POST | `/api/v1/ai/builder/runs/{id}/cancel` | 取消 |
| GET | `/api/v1/ai/builder/runs/{id}/events` | SSE |

完整请求/响应示例见 [`API.md`](API.md)。

---

## 8. SSE 事件契约及恢复限制

| 事件 | 持久化 | 关键（不受 500 上限） |
|---|---|---|
| `run.created` / `run.started` | ✅ | 部分 |
| `asset.created` / `asset.updated` / `asset.cloned` | ✅ | ✅ |
| `validation.completed` | ✅（预留） | ✅ |
| `debug.linked` | ✅ | ✅ |
| `plan.ready` | ✅ | ✅ |
| `run.completed` / `run.failed` / `run.cancelled` / `run.cancel_requested` | ✅ | ✅ |
| `model.delta` | ❌ 瞬时 | — |
| `stream.closed` | ❌ 哨兵 | — |

**恢复限制**：
- `after=N` 可续传已持久化事件；实测重连两次事件序列一致且**不重复执行**。
- `model.delta` 不承诺回放；最终结果以持久化 `run.summary/output` 与资产记录为准。
- 关键事件超 500 条仍入库，长任务不会丢失资产操作状态。

---

## 9. 六类资产创建及复用证据（E2E-03）

真实 Builder 在同一工作空间内创建出全部六类资产：

```
types=['agent', 'knowledge_base', 'prompt', 'skill', 'tool', 'workflow']
```

| 类型 | 证据 |
|---|---|
| Agent | E2E-01 创建并引用已发布 Skill |
| Skill | 新建标准 Skill（含 references 文件） |
| Prompt | 新建模板 |
| Tool | HTTP Tool（respecting SSRF 规则） |
| Workflow | 两节点 steps |
| Knowledge Base | source_type/source_ref 定义 |

复用证据：E2E-01 中 Builder 先搜索并复用了既有 `b3-boundary-*` Skill，
`types={'agent'}` 说明未重复创建 Skill。

---

## 10. 真实 AI 创建 AI 的完整运行证据（E2E-01，14 项）

| 步骤 | 结果 |
|---|---|
| 创建工作空间（WSP） | PASS |
| 提交构建请求（202 + ABR + TaskRun） | PASS |
| 真实模型 Builder Run 成功 | PASS |
| 实际创建 Agent 草稿并纳入工作空间 | PASS |
| 复用既有 Skill（未重复创建） | PASS |
| 生成真实发布计划（ready） | PASS |
| Agent 引用已发布 Skill（依赖真实） | PASS |
| Builder 未自动发布（capability 仍 draft） | PASS |
| 用户按计划先发布资产版本 | PASS |
| 用户通过授权接口发布 Capability（锁定 asset_version/model） | PASS |
| 正式执行返回符合 Schema 的测试用例（title/steps/expected） | PASS |
| SSE 交付 `run.created → run.started → asset.created → plan.ready → run.completed` | PASS |
| 会话消息持久化（user + assistant） | PASS |
| 工作空间详情恢复资产与计划 | PASS |

---

## 11. 草稿变更及并发控制证据（E2E-02/05）

- 多轮：同一工作空间第二轮修改产生 `versions=[(3,draft),(2,published),(1,draft)]`，
  **published 版本未被污染**。
- 变更后旧发布计划自动 `stale`。
- 并发：`expected_version=1` 而实际为 2 → 返回
  `{"error":"version_conflict","expected":1,"actual":2,"hint":"重新读取资产后再修改"}`，
  **不覆盖他人修改**。

---

## 12. 调试、修正及发布准备证据（E2E-04）

- 对真实已发布 Capability 执行 `debug_run`，产生独立 `ai_runs` 记录
  （`debug_run_ids=['01a259d4-…']`），可通过正式 `/ai/runs/{id}` 查询状态。
- 自动修正次数受限：`usage.debug_runs=2 ≤ 3`。
- 失败时如实报告真实 `error_code`，不伪造成功。
- 发布计划含 `checks`、`dependencies`、`required_actions`、`fingerprint`；
  资产未发布时给出 `publish_asset:<id>` 待办而非虚假 ready。

---

## 13. 安全及权限验证（E2E-05，12 项）

| 断言 | 结果 |
|---|---|
| 无 `ai:builder:use` 无法访问 Builder | PASS（403） |
| 跨项目访问工作空间 | PASS（403） |
| 跨项目提交构建请求 | PASS（403） |
| Builder Run 可取消（cancel_requested） | PASS |
| 取消后进入 cancelled 终态 | PASS |
| 重复取消幂等 | PASS |
| 响应不泄漏模型凭据 | PASS |
| 并发编辑冲突检测 | PASS |
| 执行期撤权后访问被拒绝 | PASS（403） |
| Builder 工具面不含正式发布操作 | PASS |
| Builder 工具集为受控集合 | PASS |
| 脚本类 Tool 仍被拒绝 | PASS（422） |

补充（单元层）：模型无法传 `user_id/project_id`；Tool 闭包绑定可信上下文；
`create_asset_draft` 走白名单校验，脚本类型在写库前即失败。

---

## 14. 新增依赖、文件及代码量

**依赖**：无新增（复用 `agno[openai,mcp]==3.3.2`）。

| 文件 | 行数 | 类型 |
|---|---|---|
| `modules/ai_hub/builder.py` | 374 | 新增 |
| `modules/ai_hub/builder_tools.py` | 813 | 新增 |
| `modules/ai_hub/builder_api.py` | 247 | 新增 |
| `migrations/versions/0015_ai_builder.py` | 220 | 新增 |
| `tests/test_ai_builder.py` | 203 | 新增 |
| `modules/ai_hub/models.py` | +150 | 修改 |
| `modules/ai_hub/runtime.py` | +30 | 修改（关键事件/Builder 维度） |
| `modules/ai_hub/providers.py` | +20 | 修改（usage 未知语义） |
| `modules/ai_hub/application.py` | +2 | 修改（依赖解析公开） |
| `verix/main.py` | +330 | 修改（Builder 接线） |
| `workers/ai_tasks.py` | +30 | 修改（ai.builder 任务） |
| `identity/permissions.py` | +10 | 修改（ai:builder:use） |

合计新增约 1 860 行（含测试与迁移）。

---

## 15. 现有基础设施复用情况

| 复用 | 方式 |
|---|---|
| Agno Agent / Tool / Model | Builder 自身即 Agno Agent |
| TaskRun / Celery / RabbitMQ / Redis | `ai.builder` 任务，零新调度 |
| `ai_run_events` | 同一事件协议（增加 builder_run_id 维度） |
| AssetService / CapabilityService / ResourceService | 全部写入经此 |
| Runtime Provider | Debug Run 与正式执行同一 Provider |
| RBAC / Projects | `ai:builder:use` + 项目归属 |
| Audit | 请求级审计中间件覆盖 `/ai` |
| Alembic 业务编号触发器 | WSP/ABR/ABP 三个序列 |

---

## 16. 全部测试命令及结果

```bash
cd apps/backend
ruff check .                 # All checks passed
ruff format --check .        # 119 files already formatted
python -m pytest -q          # 68 passed（含 10 项 Builder 单测）
uv run pyright               # 0 errors
uv run lint-imports          # 13 contracts kept
```

```bash
# 迁移
alembic upgrade head         # 空库 verix_b3：PASS
alembic check                # 空库 + 现有库：No new upgrade operations
pip-audit                    # No known vulnerabilities
```

```bash
# 真实模型 E2E（隔离 PG:5433 / Redis:6380 / RabbitMQ:5673 + 真实 Worker/Beat）
cd poc/ai-hub
python experiments/b03_e2e01.py            # 14 PASS
python experiments/b03_e2e02_03_04.py      # 17 PASS
python experiments/b03_e2e05_security.py   # 12 PASS
```

| 批次 | 断言 | 结果 |
|---|---|---|
| Batch 03 E2E-01 | 14 | PASS |
| Batch 03 E2E-02/03/04/06 | 17 | PASS |
| Batch 03 E2E-05 | 12 | PASS |
| **Batch 03 合计** | **43** | **43 PASS / 0 FAIL / 0 BLOCKED** |

---

## 17. Batch 02 API 兼容性说明

- `/api/v1/ai/*` 的 16 个 Batch 02 端点签名与语义**未变**；Builder 只新增前缀
  `/api/v1/ai/builder/*`。
- `ai_run_events.run_id` 改为可空以支持 Builder 维度，但 Batch 02 的读写路径行为不变
  （写资产 Run 事件时仍传 `run_id`，`builder_run_id` 为 NULL，CHECK 约束保证互斥）。
- `usage` 语义修正：Token 未知时为 `null` 而非 0，并新增 `cost_known=false`。
  **这是兼容性改进**：原先的 0 会被误读为"零成本"。
- Batch 02 全部 82 项验收断言重跑通过（见 §16 前的回归结果），无回归。

---

## 18. AI Builder 前端接入说明

见 [`API.md`](API.md) §5（典型流程）与 §7（已知限制）。要点：

1. 全部 Builder 接口需 `ai:builder:use`；模型凭据前端不可见。
2. 提交流程：`POST workspaces` → `POST messages` → 订阅 `runs/{id}/events` → 读 `runs/{id}`。
3. 刷新恢复：`GET workspaces/{id}` 一次取回资产 + 消息 + 计划。
4. 发布必须由用户点击触发 Batch 02 的 publish 接口；按计划的 `required_actions` 先发布资产。
5. SSE 需用 `fetch` + `ReadableStream`（原生 `EventSource` 不能带 Bearer header）。
6. `usage` Token 可能为 `null`，不得显示为 0。

---

## 19. 未完成事项、限制及阻塞

| 项 | 状态 | 说明 |
|---|---|---|
| Builder 前端 | DEFERRED | Batch 02-F |
| 业务模块集成（BIZ-01） | DEFERRED | Batch 04 |
| OpenSandbox / 不可信代码执行 | DEFERRED | 明确禁止执行 |
| 完整 Dataset / Experiment / LLM Judge | DEFERRED | Batch 05 |
| Git 式分支/复杂合并/实时协同 | DEFERRED | 本批不实现 |
| Agno Session 历史复用 | 未采用 | 会话上下文由 `ai_builder_messages` 提供，避免双写 |
| `debug_run` 内联执行 | 设计选择 | 避免单 Worker 等待子任务死锁；受 240s 墙钟约束 |
| 事件 500 条上限 | 已知限制 | 关键事件不受限 |
| SSRF TOCTOU 毫秒窗口 | 已知残余风险 | 发布校验 + 执行复核 + 不跟随重定向 |

**无阻塞项。**

---

## 20. Git 工作区状态

- 分支 `dev`，HEAD `b1e9dff`（Batch 02 提交），**本批未提交**
- 修改：`main.py`、`models.py`、`runtime.py`、`providers.py`、`application.py`、
  `identity/permissions.py`、`workers/ai_tasks.py`、`migrations/env.py`、
  `tests/test_api.py`、`tests/test_ai_hub.py`
- 新增：`builder.py`、`builder_tools.py`、`builder_api.py`、
  `0015_ai_builder.py`、`tests/test_ai_builder.py`、`docs/ai-hub/batch-03/`
- 未跟踪：`poc/`（实验脚手架与证据）
- **未提交、未推送、未部署**

---

## 21. Gate 03 结论

**Gate 03：PASS**

真实产品闭环已跑通：

> 用户自然语言需求 → Builder 搜索复用 → 实际创建 AI 资产 → 配置依赖 →
> 调试执行 → 检查结果 → 修正草稿 → 准备发布 → 用户授权发布 → 正式执行

| 强制条件 | 结果 |
|---|---|
| Builder 真实操作持久化资产 | PASS（E2E-01/03） |
| 多轮会话及工作空间可恢复 | PASS（E2E-02/06） |
| AI 与人工使用统一资产体系 | PASS（同一 AssetService 与发布接口） |
| 正式资产和依赖版本不被污染 | PASS（E2E-02 版本证据） |
| 权限、安全和发布边界有效 | PASS（E2E-05） |
| 不可信代码执行被禁止 | PASS |
| Builder 与 Runtime 复用现有基础设施 | PASS（零新调度/协议/引擎） |
| Batch 02 原有核心功能无回归 | PASS（82/82） |
| 无影响核心目标的未解决阻塞 | PASS |