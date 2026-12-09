# AI Builder 后端 API 契约（Batch 03）

> 面向 Batch 02-F / AI Builder 前端。所有接口位于 `/api/v1/ai/builder`。
> 鉴权：`Authorization: Bearer <access_token>`，需要权限 `ai:builder:use`。
> 所有接口都要 `project_id`，并做「RBAC + 项目归属 + 工作空间归属」三重校验。

## 0. 与 Batch 02 API 的关系

- Batch 02 的 16 个 `/api/v1/ai/*` 接口**完全保持不变**（向后兼容）。
- Builder 只新增 `/api/v1/ai/builder/*`，复用同一 Run/SSE/权限/审计体系。
- Builder 的资产、Capability、Run 仍通过 Batch 02 接口查询与发布。

## 1. 权限

| 权限 | 说明 |
|---|---|
| `ai:builder:use` | 使用 Builder（消耗模型预算，默认仅超级管理员） |
| `ai:asset:read/write` | 资产读写（Builder 内部同样受此约束） |
| `ai:capability:publish` | 用户最终发布 |
| `ai:run:read` | 读取 Debug/正式 Run |

## 2. 工作空间

### 2.1 创建 `POST /workspaces` → 201

```json
{ "project_id": "uuid", "name": "测试设计 Agent 构建", "description": "可选" }
```

响应：

```json
{
  "workspace_id": "uuid",
  "business_number": "WSP-000001",
  "project_id": "uuid",
  "owner_id": "uuid",
  "name": "测试设计 Agent 构建",
  "description": null,
  "status": "active",
  "created_at": "...",
  "updated_at": "...",
  "archived_at": null
}
```

### 2.2 列表 `GET /workspaces?project_id=` → 200

返回当前用户在项目内的活动/归档工作空间（按 updated_at 倒序，最多 100）。

### 2.3 详情 `GET /workspaces/{workspace_id}?project_id=` → 200

```json
{
  "workspace": { "workspace_id": "...", "status": "active", "name": "..." },
  "assets": [{ "asset_id": "uuid", "role": "working" }],
  "messages": [
    { "id": "...", "role": "user", "content": "...", "builder_run_id": null,
      "metadata": {}, "created_at": "..." },
    { "id": "...", "role": "assistant", "content": "总结...", "builder_run_id": "uuid",
      "metadata": { "touched_assets": ["uuid"], "debug_runs": ["uuid"] }, "created_at": "..." }
  ],
  "plans": [
    { "plan_id": "...", "business_number": "ABP-000001", "capability_id": "...",
      "status": "ready", "fingerprint": "…", "created_at": "..." }
  ]
}
```

**用于刷新/重连后恢复**：资产集合、会话消息、发布计划一次取回。

### 2.4 重命名 / 归档 `PATCH /workspaces/{workspace_id}` → 200

```json
{ "name": "新名称", "description": "可选", "archived": false }
```

归档只改变工作空间状态，**不删除任何正式资产**。

### 2.5 消息列表 `GET /workspaces/{id}/messages?project_id=` → 200

按时间升序，最多 500 条。

### 2.6 资产集合 `GET /workspaces/{id}/assets?project_id=` → 200

```json
[{ "asset_id": "uuid", "type": "agent", "name": "b3-case-agent", "status": "draft" }]
```

### 2.7 发布计划 `GET /workspaces/{id}/plans?project_id=` → 200

```json
[{
  "plan_id": "uuid",
  "business_number": "ABP-000001",
  "capability_id": "uuid",
  "status": "ready | stale",
  "fingerprint": "sha256",
  "plan": {
    "capability_name": "b3-case-cap",
    "execution_type": "agent",
    "next_version": 2,
    "asset_id": "uuid",
    "dependencies": { "skills": [{ "asset_id": "...", "name": "...", "version": 2 }] },
    "checks": [{ "check": "asset_published", "ok": false, "detail": "资产尚未发布..." }],
    "required_actions": ["publish_asset:<uuid>"],
    "requires": ["ai:capability:publish"],
    "note": "发布计划不含授权；用户需通过正式发布接口执行"
  },
  "created_at": "..."
}]
```

## 3. 提交构建请求

### `POST /workspaces/{workspace_id}/messages` → 202

```json
{ "message": "创建一个测试设计 Agent …" }
```

响应：

```json
{
  "run_id": "uuid",
  "business_number": "ABR-000001",
  "workspace_id": "uuid",
  "status": "queued",
  "task_run_id": "uuid"
}
```

- 用户消息立即持久化；Builder 异步执行（真实 Celery Worker）。
- 同一工作空间可多次提交，形成多轮构建；Builder 从消息历史与工作资产集合恢复上下文。

## 4. Builder Run

### 4.1 查询 `GET /runs/{run_id}?project_id=` → 200

```json
{
  "run_id": "uuid",
  "business_number": "ABR-000001",
  "workspace_id": "uuid",
  "status": "queued | running | cancel_requested | succeeded | failed | cancelled | timed_out",
  "summary": "本轮总结（assistant 消息同源）",
  "output": {
    "touched_assets": ["uuid"],
    "debug_run_ids": ["uuid"],
    "draft_writes": 3
  },
  "error_code": null,
  "error_message": null,
  "usage": {
    "input_tokens": 1234,
    "output_tokens": 567,
    "duration_ms": 21000,
    "cost_known": false,
    "tool_writes": 3,
    "debug_runs": 1
  },
  "debug_run_ids": ["uuid"],
  "task_run_id": "uuid",
  "trace_id": "builder-<uuid>",
  "created_at": "...",
  "updated_at": "..."
}
```

> `usage.cost_known=false` 表示**未获得供应商计费数据**；Token 为 `null` 时表示未知，
> 不得解释为 0 消耗。

### 4.2 取消 `POST /runs/{run_id}/cancel?project_id=` → 200

| 当前状态 | 结果 |
|---|---|
| `queued` | → `cancelled`（Worker 不再领取） |
| `running` | → `cancel_requested`（Worker 在结束边界检查后置 `cancelled`） |
| 终态 | 幂等返回当前状态 |
| 跨项目 / 无权限 | 403 |

同步底层 `TaskRun` 取消；已发出的模型请求无法保证即时中断。

### 4.3 事件流 `GET /runs/{run_id}/events?project_id=&after=N` → `text/event-stream`

```
event: run.created
id: 1
data: {"run_id":"…","seq":1,"type":"run.created","data":{"kind":"builder"}}

event: asset.created
id: 2
data: {"run_id":"…","seq":2,"type":"asset.created","data":{"asset_id":"…","type":"agent","name":"…"}}

event: plan.ready
id: 3
data: {"run_id":"…","seq":3,"type":"plan.ready","data":{"plan_id":"…","ready":true}}

event: run.completed
id: 4
data: {"run_id":"…","seq":4,"type":"run.completed","data":{"builder_run_id":"…"}}

event: stream.closed
data: {"run_id":"…","status":"succeeded"}
```

事件类型与 Batch 02 完全一致（同一协议、同一表）：
`run.created / run.started / asset.created / asset.updated / asset.cloned /
validation.completed / debug.linked / plan.ready / run.cancel_requested /
run.cancelled / run.completed / run.failed / stream.closed`。

- `after=N` 续传；终态后发 `stream.closed` 关闭；无事件时 15s 心跳。
- 关键事件（资产操作/校验/计划/终态）**不受 500 条上限影响**。
- 浏览器原生 `EventSource` 无法带 Bearer header，请用 `fetch` + `ReadableStream`
  或 `@microsoft/fetch-event-source`。

## 5. 前端典型流程

```
1. POST /workspaces                                → workspace_id
2. POST /workspaces/{id}/messages  {message}       → run_id (202)
3. GET  /builder/runs/{run_id}/events              → 实时进度
4. GET  /builder/runs/{run_id}                     → 最终 summary / touched_assets
5. GET  /builder/workspaces/{id}                   → 资产 + 消息 + 计划（刷新恢复）
6. GET  /builder/workspaces/{id}/plans             → 发布计划（含 required_actions）
7. 用户确认后：
   POST /ai/assets/{asset_id}/publish?project_id=    （按 required_actions 先发布资产）
   POST /ai/capabilities/{cap_id}/publish?project_id= {"model_resource_id": "..."}
8. POST /ai/runs                                    → 正式执行
9. GET  /ai/runs/{id}                               → 最终结构化产出
```

## 6. 错误码

| 状态 | 场景 |
|---|---|
| 401 | 缺少/无效 token |
| 403 | 无 `ai:builder:use`、跨项目、非工作空间所有者 |
| 404 | 工作空间 / Builder Run 不存在或不属于该项目 |
| 409 | 向已归档工作空间提交构建 |
| 422 | 参数非法（消息过长、字段未知） |

## 7. 已知限制

1. `debug_run` 为内联执行（避免单 Worker 自锁），因此单次调试最长受 Builder 墙钟（240s）约束。
2. 自动修正最多 3 次；超出后 Builder 如实报告失败，不会伪造成功。
3. Builder 不读取 Agno Session 历史，多轮上下文来自 `ai_builder_messages`。
4. 事件保留上限 500，关键事件除外。
5. `usage` 中 Token 可能为 `null`（未知），前端不得显示为 0 成本。