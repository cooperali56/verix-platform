# Batch 02 — 架构与数据模型（最终）

> 状态：已实施 | 日期：2026-12-09

## 1. 最终架构

```
FastAPI (verix.main)
  └─ modules/ai_hub
       ├─ api.py           HTTP 契约（/api/v1/ai/*）
       ├─ application.py   用例：资产/版本/Capability/资源/Run
       ├─ domain.py        领域规则（配置白名单、脚本拒绝、Skill 路径安全）
       ├─ contracts.py     传输无关 DTO + RuntimeProvider 协议
       ├─ models.py        6 张表 ORM
       ├─ providers.py     AgnoProvider / DirectProvider（Agno 边界收敛）
       ├─ runtime.py       快照解析 + 执行（Worker 侧）
       ├─ native_tools.py  受控原生 Tool 注册
       └─ registry.py      原生 Tool 注册表
  └─ workers/ai_tasks.py   ai.execute 任务（复用 TaskRun 状态机）
```

**AI Hub 不新建**：调度器、队列、认证、权限、审计、连接池、迁移工具。

## 2. 版本事实来源

| 对象 | 事实来源 | 说明 |
|---|---|---|
| 资产 / 版本 / 发布 | **VERIX**（`ai_assets` + `ai_asset_versions`） | Agno 仅作执行引擎，不承担版本存储 |
| Capability / 发布快照 | **VERIX**（`ai_capabilities` + `ai_capability_versions`） | 发布时锁定资产版本、依赖版本、模型资源 |
| Run | **VERIX**（`ai_runs` + `task_runs`） | AI Run 关联 TaskRun；状态由 Worker 更新 |
| Step / Attempt / Trace | **Agno 运行记录**（不复制） | 仅保留 token/耗时/错误/Trace 关联 |

发布快照不可变：`ai_capability_versions` 只在发布时写入；草稿写入 `ai_asset_versions`，不影响既有 published 行。

## 3. 数据模型（6 张表）

| 表 | 关键字段 | 说明 |
|---|---|---|
| `ai_assets` | id, business_number(AST), project_id, type, name, config(JSONB), status | 六类资产统一元数据 |
| `ai_asset_versions` | asset_id, version, stage, config_snapshot | 草稿/发布快照 |
| `ai_capabilities` | id, business_number(CAP), execution_type, input/output_schema, asset_id | 调用契约 |
| `ai_capability_versions` | capability_id, version, stage, asset_version, model_resource_id, dependencies | 发布快照（锁定依赖） |
| `ai_resources` | id, business_number(RES), type, config | 模型 / HTTP / MCP / Secret 引用 / 执行配置 |
| `ai_runs` | id, business_number(AIR), capability_id/version, provider, status, input/output, usage, task_run_id | AI Run |

**业务编号**：AST / CAP / RES / AIR，独立 Sequence，复用 `verix_assign_business_number` 触发器。

**跨模块引用**：`ai_runs.task_run_id` 在数据库层有 FK（`ON DELETE SET NULL`），ORM 层为软引用，避免 `ai_hub` 模型加载依赖 `tasks` 模块注册顺序。

## 4. 依赖锁定模型

Capability 发布时计算 `dependencies`：

```json
{
  "skills": [{"asset_id": "...", "name": "...", "version": 2}],
  "tools":  [{"asset_id": "...", "name": "...", "version": 1}],
  "mcp_servers": {"<resource-id>": {"transport": "stdio", "command": "...", "args": ["..."]}}
}
```

- 依赖未发布 → 发布拒绝（422）。
- 发布后修改依赖草稿 → 已发布快照不变（有测试断言）。
- MCP 连接配置进入快照 → 运行期无需再查库即可建立受控连接。

**已知边界**：Agno 原生 Agent 快照不序列化 `skills`（Batch 01-R 实测），因此 Skill 版本锁定由 VERIX 在 Capability 快照完成，而非依赖 Agno。

## 5. Runtime Provider 契约

```python
class RuntimeProvider(Protocol):
    name: str
    def execute(self, request: ExecutionRequest) -> Awaitable[ExecutionResult]: ...
    def stream(self, request: ExecutionRequest) -> AsyncIterator[dict[str, Any]]: ...
```

- `ExecutionRequest` 携带 `ResolvedExecution`（已锁定快照），不含 Agno 类型。
- `ExecutionResult` 统一 `output / usage / trace_id / error_code / error_message`。
- 两个实现：`AgnoProvider`（Agent/Workflow/Direct/Tool）、`DirectProvider`（openai SDK）。
- 上游框架调用集中在 `_agno_*` 边界函数，返回 `Any`，不向领域层泄漏。

**执行类型**：`direct_llm` / `agent` / `workflow` / `tool`（tool 支持 http / native / mcp；script 一律拒绝）。

## 6. 安全边界

| 风险 | 措施 |
|---|---|
| 不可信代码 | 无 eval/exec/subprocess/动态导入；`script` 类型 Tool 创建即拒绝（422），运行期再次拒绝 |
| 凭据 | 资源只存 `api_key_env`，明文 `api_key` 在 API 入口拒绝；模型调用从环境变量读取 |
| 日志/Trace | 复用 VERIX structlog 脱敏（token/secret/key 字段） |
| HTTP 出站 | `httpx.Client(trust_env=False)`，模型调用同样绕过宿主代理 |
| SSRF | 仅允许已发布快照中的 URL；不跟随重定向 |
| MCP | 必须经 `mcp_connection` 资源并在发布快照中锁定；未授权返回 `mcp_not_authorized` |
| 草稿 | 正式执行只接受 published Capability 版本（未发布 → 409） |
| 授权 | 全部路径经 RBAC + 项目作用域；Worker 执行前再次解析已发布快照 |

## 7. 异步执行

```
POST /ai/runs → AiRun(queued) + TaskRun(queued)  [同一事务]
      ↓ Beat (DatabaseScheduler) dispatch_tick
RabbitMQ → Celery Worker → ai.execute handler
      ↓
resolve published snapshot → Provider.execute() → 更新 AiRun(succeeded/failed) + usage
```

- 复用 `TaskRun` 状态机（queued/running/cancel_requested/succeeded/failed/cancelled/timed_out）。
- 幂等：`ai_runs(actor_id, idempotency_key)` 唯一；Worker 见到终态直接跳过，避免重复模型调用。
- 失败必须落库：handler 捕获异常写 `ai_runs.error_code`，避免 Run 永久停留在 running。
- 超时：`ai.execute` 任务超时 300s，由既有 `asyncio.timeout` 机制处理。

## 8. 权限

新增 9 个权限点，全部归 `ai_hub` 模块：

`ai:asset:read|write`、`ai:capability:read|publish`、`ai:resource:read|write`、`ai:run:read|submit|cancel`

项目作用域：非 super_admin 只能操作自己拥有的项目（`ProjectRecord.owner_id`）。

## 9. Batch 02-R 补齐（2026-12-09）

### 9.1 Run 取消

- `POST /ai/runs/{id}/cancel`：排队 → `cancelled`；运行中 → `cancel_requested`；终态幂等返回。
- 同步底层 `TaskRun`（`queued→cancelled`、`running→cancel_requested` + `cancel_requested_at`）。
- 复用 VERIX 取消机制，不使用 Celery revoke 强杀；Worker 在执行前后两个边界检查。
- 限制：已发出的模型请求无法保证即时中断，取消为协作式。

### 9.2 SSE 事件交付

- 新表 `ai_run_events(run_id, seq, type, data, created_at)`，唯一 `(run_id, seq)`。
- 持久化事件：`run.started / run.completed / run.failed / run.cancelled / run.cancel_requested`。
- 瞬时事件：`model.delta`（Provider 流式增量，不承诺回放）；`stream.closed` 为关闭哨兵。
- `?after=N` 游标续传；终态后关闭；15s 心跳。
- SSE 授权用 FastAPI 依赖在响应头前完成，跨项目返回 403。

### 9.3 安全增强

- **SSRF 防护**：默认拒绝回环/内网/链路本地/保留/组播/云元数据地址与 localhost 别名；解析域名后二次校验；拒绝非 HTTP(S)、URL 内嵌凭据。可用 `allow_private_network` 显式放行受控内网 Tool。
- **MCP 受控注册**：连接必须引用运维登记的 `server` 名称；禁止提交 `command`/`args`（等价任意宿主机命令）。登记方式为环境变量 `VERIX_MCP_SERVERS`。
- **Provider 能力声明**：`ProviderCapabilities(execute/stream/cancel/resume/execution_types)`，不支持的能力显式声明而非伪造输出。

### 9.4 Provider 流式

- `AgnoProvider.stream()`：基于 Agno 原生 `agent.run(stream=True)`，仅 `agent` 类型支持。
- `DirectProvider.stream()`：openai SDK `stream=True` 增量。
- 流式最终结果以持久化 Run `output` 为准。
