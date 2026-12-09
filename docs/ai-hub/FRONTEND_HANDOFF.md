# AI Hub 前端接入总索引（Backend Handoff）

> 面向 Batch 02-F 前端。所有路径以实际注册的 FastAPI 路由为准（共 **52 个 AI 端点**）。
> 不新增第二套契约；细则以各批次 `API.md` 为唯一事实来源。

---

## 0. 服务与 OpenAPI

| 项 | 值 |
|---|---|
| 基础前缀 | `/api/v1` |
| OpenAPI JSON | `GET http://<host>:8080/api/v1/openapi.json` |
| Swagger UI | `GET http://<host>:8080/api/v1/docs`（若启用） |
| 健康检查 | `GET /api/v1/health/live`、`/api/v1/health/ready` |
| 鉴权 | `Authorization: Bearer <access_token>` |
| 项目范围 | 除场景目录外，所有接口需 `project_id` |

本地开发环境：`verix-dev` Compose，入口 `http://127.0.0.1:8080`。

---

## 1. 端点分组（实际注册）

| 分组 | 数量 | 文档 |
|---|---|---|
| `/api/v1/ai/*`（Batch 02） | 16 | [`../batch-02/API.md`](../batch-02/API.md) |
| `/api/v1/ai/builder/*`（Batch 03） | 9 | [`../batch-03/API.md`](../batch-03/API.md) |
| `/api/v1/ai/integration/*`（Batch 04） | 11 | [`../batch-04/API.md`](../batch-04/API.md) |
| `/api/v1/ai/eval/*`（Batch 05） | 16 | [`../batch-05/API.md`](../batch-05/API.md) |

---

## 2. 模块对接表

### 2.1 Workspace（AI Builder 工作空间）

| 动作 | 方法与路径 | 权限 |
|---|---|---|
| 创建 | `POST /ai/builder/workspaces` | `ai:builder:use` |
| 列表 | `GET /ai/builder/workspaces?project_id=` | `ai:builder:use` |
| 详情（资产+消息+计划） | `GET /ai/builder/workspaces/{id}?project_id=` | `ai:builder:use` |
| 重命名/归档 | `PATCH /ai/builder/workspaces/{id}` | `ai:builder:use` |
| 会话历史 | `GET /ai/builder/workspaces/{id}/messages` | `ai:builder:use` |
| 提交构建 | `POST /ai/builder/workspaces/{id}/messages` → 202 | `ai:builder:use` |
| 工作资产 | `GET /ai/builder/workspaces/{id}/assets` | `ai:builder:use` |
| 发布计划 | `GET /ai/builder/workspaces/{id}/plans` | `ai:builder:use` |
| 附加评测证据 | `POST /ai/builder/workspaces/{id}/evidence` → 201 | `ai:builder:use` |

状态：`active | archived`；Builder Run 状态见 §2.7。

### 2.2 Assets

| 动作 | 方法与路径 | 权限 |
|---|---|---|
| 创建 | `POST /ai/assets` → 201 | `ai:asset:write` |
| 引用 Skill 导入 | `POST /ai/assets/import-skill` → 201 | `ai:asset:write` |
| 详情 | `GET /ai/assets/{id}?project_id=` | `ai:asset:read` |
| 保存草稿 | `PUT /ai/assets/{id}/draft` | `ai:asset:write` |
| 版本列表 | `GET /ai/assets/{id}/versions` | `ai:asset:read` |
| 发布版本 | `POST /ai/assets/{id}/publish` | `ai:asset:write` |
| 导出 | `GET /ai/assets/{id}/export` | `ai:asset:read` |

草稿并发：`PUT draft` 接受 `expected_version`，不匹配返回 **409/422 冲突**（前端需重新拉取）。

### 2.3 Resources

| 动作 | 方法与路径 | 权限 |
|---|---|---|
| 创建 | `POST /ai/resources` → 201 | `ai:resource:write` |
| 列表 | `GET /ai/resources?project_id=` | `ai:resource:read` |
| 测试连接 | `POST /ai/resources/{id}/test` | `ai:resource:write` |
| 删除 | `DELETE /ai/resources/{id}` | `ai:resource:write` |

凭据只以 `api_key_env` 形式存在，**前端永不显示/提交明文 Key**。

### 2.4 Capabilities

| 动作 | 方法与路径 | 权限 |
|---|---|---|
| 创建 | `POST /ai/capabilities` → 201 | `ai:capability:read`+写 |
| 详情 | `GET /ai/capabilities/{id}?project_id=` | `ai:capability:read` |
| 发布 | `POST /ai/capabilities/{id}/publish` | `ai:capability:publish` |

发布请求体：`{ "model_resource_id": "uuid" }`。
**启用质量策略时**：无匹配证据 → **422**；未配置策略时行为与 Batch 02 一致。

### 2.5 Playground

| 动作 | 方法与路径 | 权限 |
|---|---|---|
| 提交运行 | `POST /ai/runs` → 202 | `ai:run:submit` |
| 查询运行 | `GET /ai/runs/{id}?project_id=` | `ai:run:read` |
| 取消 | `POST /ai/runs/{id}/cancel` | `ai:run:cancel` |

请求体：`{ project_id, capability_id, provider: "agno"|"direct", input: {...} }`。

### 2.6 Runs & Trace

| 动作 | 方法与路径 | 权限 |
|---|---|---|
| 事件流（SSE） | `GET /ai/runs/{id}/events?project_id=&after=N` | `ai:run:read` |
| 统计 | `GET /ai/eval/stats?project_id=&window=7d` | `ai:eval:read` |
| 业务溯源 | `GET /ai/integration/trace?project_id=&object_type=&object_id=` | `ai:candidate:read` |

**SSE 契约**：

```
event: run.started
id: 3
data: {"run_id":"...","seq":3,"type":"run.started","data":{...}}

event: stream.closed
data: {"run_id":"...","status":"succeeded"}
```

- `after=N` 续传；终态后发 `stream.closed` 并关闭；无事件时 15s keep-alive。
- `model.delta` 为瞬时事件，**不承诺回放**。
- 浏览器 `EventSource` 无法带 Bearer header → 用 `fetch` + `ReadableStream`。
- 断线重连不重复执行任务。

### 2.7 AI Builder

| 动作 | 方法与路径 | 权限 |
|---|---|---|
| 查询 Builder Run | `GET /ai/builder/runs/{id}?project_id=` | `ai:builder:use` |
| 取消 | `POST /ai/builder/runs/{id}/cancel` | `ai:builder:use` |
| 事件流 | `GET /ai/builder/runs/{id}/events` | `ai:builder:use` |

Builder Run 状态：`queued | running | cancel_requested | succeeded | failed | cancelled | timed_out`。

### 2.8 Quality（评测与门禁）

| 动作 | 方法与路径 | 权限 |
|---|---|---|
| 数据集 | `POST/GET /ai/eval/datasets`、`GET /datasets/{id}` | `ai:eval:write/read` |
| 版本 | `POST /datasets/{id}/versions`、`POST /dataset-versions/{id}/publish` | `ai:eval:write` |
| 样本 | `POST/GET /dataset-versions/{id}/samples` | `ai:eval:write/read` |
| 从 Run 导入 | `GET /datasets/{id}/suggest-samples` | `ai:eval:read` |
| 评测器 | `POST/GET /ai/eval/evaluators` | `ai:eval:write/read` |
| 实验 | `POST/GET /ai/eval/experiments`、`GET /{id}` | `ai:eval:run/read` |
| 结果 | `GET /experiments/{id}/results` | `ai:eval:read` |
| 取消实验 | `POST /experiments/{id}/cancel` | `ai:eval:run` |
| 回归比较 | `GET /experiments/{candidate}/compare/{baseline}` | `ai:eval:read` |
| 人工评价 | `POST /results/{id}/review` | `ai:eval:review` |
| 门禁策略 | `PUT/GET /quality-policies` | `ai:quality:manage/read` |
| 质量检查 | `POST /quality-checks` | `ai:eval:read` |

结果状态：`passed | quality_failed | schema_failed | ai_failed | evaluator_failed | cancelled | not_run | pending_human`。

### 2.9 Business Scene & Binding

| 动作 | 方法与路径 | 权限 |
|---|---|---|
| 场景目录 | `GET /ai/integration/scenes` | `ai:scene:read` |
| 兼容能力 | `GET /scenes/{key}/capabilities?project_id=` | `ai:scene:read` |
| 绑定 | `POST /ai/integration/bindings` → 201 | `ai:scene:bind` |
| 当前绑定 | `GET /bindings/{key}?project_id=` | `ai:scene:read` |
| 执行场景 | `POST /scenes/{key}/execute` → 202 | `ai:scene:execute` |
| 候选查询 | `GET /candidates/{id}?project_id=` | `ai:candidate:read` |
| 采用 | `POST /candidates/{id}/adopt` | `ai:candidate:adopt` |
| 拒绝 | `POST /candidates/{id}/reject` | `ai:candidate:adopt` |
| 反馈 | `POST /ai/integration/feedback` → 201 | `ai:feedback:write` |
| 适配器就绪度 | `GET /ai/integration/adapters` | `ai:scene:read` |

---

## 3. 通用约定

### 错误结构

```json
{ "code": "conflict|forbidden|not_found|validation_error|...",
  "message": "...", "request_id": "..." }
```

| 状态 | 含义 |
|---|---|
| 401 | 无/过期 token |
| 403 | 无权限或跨项目 |
| 404 | 资源不存在或不属于该项目 |
| 409 | 业务模块未就绪（采用）/ 并发冲突 |
| 422 | 参数/契约/质量门禁不通过 |

### 分页

| 资源 | 默认 | 上限 |
|---|---|---|
| 样本 | 50 | 100 |
| 实验 | 20 | 100 |
| 结果 | 50 | 100 |
| 工作空间 | 100（内部上限） | — |

响应形如 `{ "total": n, "limit": l, "offset": o, "items": [...] }`（列表型接口）。

### 数量与预算限制

| 项 | 上限 |
|---|---|
| 单次写入样本 | 200 |
| 实验重复次数 | 5 |
| 实验并发 | 4 |
| 单实验评测器 | 10 |
| Builder 草稿写入 | 40 |
| Builder 调试次数 | 3 |

### 状态分离（必须分别展示）

| 维度 | 展示位置 |
|---|---|
| AI 执行状态 | Run 卡片 |
| 质量状态 | 评测结果 |
| 业务采用状态 | 候选结果 |

**禁止**把「AI Run 成功」显示为「质量通过」或「业务已采用」。

---

## 4. 关键交互流程

**构建资产**：
```
POST /ai/builder/workspaces → POST /messages(202) → SSE /runs/{id}/events
→ GET /runs/{id} → GET /workspaces/{id}（刷新恢复）
```

**发布**：
```
GET /workspaces/{id}/plans（required_actions）
→ POST /ai/assets/{id}/publish
→ POST /ai/capabilities/{id}/publish {model_resource_id}
（若启用门禁：先 POST /ai/eval/quality-checks 且 passed=true）
```

**业务调用**：
```
POST /ai/integration/scenes/{key}/execute（带 Idempotency-Key）
→ GET /ai/runs/{id}/events
→ GET /ai/integration/candidates/{id}
→ POST /ai/integration/candidates/{id}/adopt {indexes}
```

---

## 5. 后端已知限制（前端需兜底）

1. 真实业务模块未实现 → 采用返回 **409**，UI 必须显示「业务模块未就绪」，不得显示成功。
2. Token 可能为 `null` → 显示「未知」，不显示 0。
3. 成本 `cost_known=false` → 显示「未确认」。
4. `model.delta` 不可回放；刷新后以持久化 `run.summary/output` 为准。
5. 事件上限 500（关键事件不受限）。
6. 归档工作空间不删除正式资产。
7. 质量门禁启用后，草稿/依赖/模型变化会使旧证据失效 → 需重新评测。