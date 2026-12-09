# AI Hub 后端 API 契约（Batch 02 / 02-R）

> 面向后续 Batch 02-F 前端与业务集成。所有接口位于 `/api/v1/ai`，需 `Authorization: Bearer <access_token>`。
> 错误响应统一为 VERIX 契约：`{ "code": "...", "message": "...", "request_id": "..." }`（不泄漏内部细节）。
> 所有需 `project_id` 的接口都会做 **RBAC 权限 + 项目归属** 双重校验。

## 0. 约定

| 项 | 说明 |
|---|---|
| 鉴权 | `Authorization: Bearer <JWT access token>`（5 分钟有效，需用 refresh 续期） |
| 项目隔离 | 非 super-admin 仅能访问 `ProjectRecord.owner_id == 当前用户` 的项目 |
| 分页 | 当前列表接口无分页（上限 100），后续按需补充 |
| 业务编号 | 资产 `AST-xxxxxx`、能力 `CAP-xxxxxx`、资源 `RES-xxxxxx`、运行 `AIR-xxxxxx` |
| 时间 | ISO-8601 UTC |

## 1. 权限点

| 权限 | 用途 |
|---|---|
| `ai:asset:read` | 读取资产、版本、导出 Skill |
| `ai:asset:write` | 创建资产、保存草稿、发布资产、导入 Skill |
| `ai:capability:read` | 读取 Capability |
| `ai:capability:publish` | 创建 Capability、发布 Capability |
| `ai:resource:read` | 读取资源 |
| `ai:resource:write` | 创建资源 |
| `ai:run:read` | 查询 Run、订阅 SSE |
| `ai:run:submit` | 提交 Run |
| `ai:run:cancel` | 取消 Run |
| `ai:network:private` | **敏感权限**：允许 AI 资源访问内网/回环地址（SSRF 白名单），默认仅超级管理员 |

## 2. 资产 Asset

### 2.1 创建资产 `POST /api/v1/ai/assets` → 201

> `allow_private_network: true` 需要 `ai:network:private` 权限，否则 403。

```json
{
  "project_id": "uuid",
  "type": "agent | skill | tool | workflow | prompt | knowledge_base",
  "name": "case-design-agent",
  "description": "可选",
  "config": { }
}
```

`config` 按类型白名单校验（含未知键 → 422）：

| 类型 | 允许键 |
|---|---|
| agent | instructions(必填), model_resource_id, tools, skills, output_schema |
| skill | instructions, references, scripts, allowed_tools, license, metadata |
| tool | tool_type(http/mcp/native/script), url, method, headers, input_schema, output_schema, command, mcp_server_id, allow_private_network |
| workflow | steps, input_schema, output_schema |
| prompt | template(必填), variables, output_schema |
| knowledge_base | source_type, source_ref, metadata |

响应：

```json
{
  "id": "uuid",
  "business_number": "AST-000123",
  "project_id": "uuid",
  "owner_id": "uuid",
  "type": "agent",
  "name": "case-design-agent",
  "description": null,
  "tags": {},
  "status": "draft",
  "enabled": true,
  "config": { "instructions": "..." },
  "created_at": "...",
  "updated_at": "..."
}
```

### 2.2 列表 `GET /api/v1/ai/assets?project_id=&type=` → 200

返回 `Asset[]`。

### 2.3 详情 `GET /api/v1/ai/assets/{asset_id}?project_id=` → 200 / 404

### 2.4 保存草稿 `PUT /api/v1/ai/assets/{asset_id}/draft?project_id=` → 200

```json
{ "config": { }, "notes": "可选" }
```

返回新版本 `AssetVersion`（`stage: "draft"`）。**不改变已发布版本**。

### 2.5 发布资产 `POST /api/v1/ai/assets/{asset_id}/publish?project_id=` → 200

```json
{ "notes": "可选" }
```

返回 `AssetVersion`（`stage: "published"`）。

### 2.6 版本列表 `GET /api/v1/ai/assets/{asset_id}/versions?project_id=` → 200

```json
[{ "id": "...", "asset_id": "...", "version": 3, "stage": "published",
   "config_snapshot": { }, "notes": null, "created_at": "..." }]
```

### 2.7 导入 Skill `POST /api/v1/ai/assets/import-skill` → 201

```json
{
  "project_id": "uuid",
  "name": "boundary-analysis",
  "description": "边界值分析",
  "skill_content": "# 指令正文",
  "references": { "cheatsheet.md": "内容" },
  "scripts": { "gen.py": "内容" }
}
```

返回 `Asset`（`type: "skill"`）。脚本仅保存，**不可执行**。

### 2.8 导出 Skill `GET /api/v1/ai/assets/{asset_id}/export?project_id=` → 200

```json
{
  "name": "boundary-analysis",
  "business_number": "AST-000200",
  "skill_md": "---\nname: boundary-analysis\n---\n\n# 指令正文\n",
  "references": { "cheatsheet.md": "..." },
  "scripts": { "gen.py": "..." }
}
```

非 Skill 资产 → 422。

## 3. 资源 Resource

### 3.1 创建 `POST /api/v1/ai/resources` → 201

```json
{
  "project_id": "uuid",
  "type": "model_provider | http_connection | mcp_connection | secret_reference | execution_profile",
  "name": "deepseek-flash",
  "description": "可选",
  "config": { }
}
```

**model_provider**：

```json
{ "model": "deepseek-flash", "base_url": "https://api.deepseek.com", "api_key_env": "LLM_API_KEY" }
```

- 必填 `model` / `base_url` / 凭据来源。
- **禁止明文 `api_key`**（422）；凭据以环境变量名引用。
- `base_url` 走 SSRF 校验。

**http_connection**：`{ "base_url": "https://...", "allow_private_network": false }`

> `allow_private_network: true` 需要 `ai:network:private` 权限；默认拒绝回环/内网/链路本地/保留地址、云元数据域名与 localhost 别名。

**mcp_connection**：`{ "server": "<已注册 server 名>" }`

- **禁止提交 `command` / `args`**（422）——防止任意宿主机命令执行。
- 可用 server 由运维通过环境变量 `VERIX_MCP_SERVERS` 登记。

### 3.2 列表 `GET /api/v1/ai/resources?project_id=&type=` → 200

### 3.3 详情 `GET /api/v1/ai/resources/{resource_id}?project_id=` → 200

## 4. Capability

### 4.1 创建 `POST /api/v1/ai/capabilities` → 201

```json
{
  "project_id": "uuid",
  "name": "case-generate",
  "description": "测试用例生成",
  "execution_type": "direct_llm | agent | tool | workflow",
  "asset_id": "uuid | null",
  "input_schema": { "type": "object", "properties": {} },
  "output_schema": { "type": "object", "properties": {} }
}
```

### 4.2 详情 `GET /api/v1/ai/capabilities/{capability_id}?project_id=` → 200

### 4.3 发布 `POST /api/v1/ai/capabilities/{capability_id}/publish?project_id=` → 200

```json
{ "model_resource_id": "uuid | null" }
```

返回 **发布快照**：

```json
{
  "id": "uuid",
  "capability_id": "uuid",
  "version": 2,
  "stage": "published",
  "execution_type": "agent",
  "asset_id": "uuid",
  "asset_version": 3,
  "model_resource_id": "uuid",
  "dependencies": {
    "skills": [{ "asset_id": "...", "name": "boundary-analysis", "version": 2 }],
    "tools": [],
    "mcp_servers": { "<resource-id>": { "server": "test-mcp", "transport": "stdio", "command": "...", "args": [] } }
  },
  "input_schema": { },
  "output_schema": { },
  "created_at": "..."
}
```

发布校验：资产必须已发布；依赖资产必须已发布（否则 422）；模型资源必须存在（否则 404）。

## 5. Run

### 5.1 提交 `POST /api/v1/ai/runs` → 202

```json
{
  "project_id": "uuid",
  "capability_id": "uuid",
  "provider": "agno | direct",
  "input": { }
}
```

响应（`queued`）：

```json
{
  "id": "uuid",
  "business_number": "AIR-000045",
  "project_id": "uuid",
  "actor_id": "uuid",
  "capability_id": "uuid",
  "capability_version": 2,
  "provider": "agno",
  "status": "queued",
  "input": { },
  "output": null,
  "error_code": null,
  "error_message": null,
  "usage": null,
  "trace_id": null,
  "task_run_id": "uuid",
  "idempotency_key": "uuid",
  "created_at": "...",
  "updated_at": "..."
}
```

错误：未发布 Capability → **409**；Capability 不属于该项目 → **422**；未知 Provider → **422**；无权限 → 403。

### 5.2 查询 `GET /api/v1/ai/runs/{run_id}?project_id=` → 200

`status`: `queued | running | cancel_requested | succeeded | failed | cancelled | timed_out`
`output`: 成功时的结构化产出（符合 Capability `output_schema`）
`usage`: `{ "input_tokens": 0, "output_tokens": 0, "duration_ms": 0 }`

### 5.3 列表 `GET /api/v1/ai/runs?project_id=&capability_id=` → 200

### 5.4 取消 `POST /api/v1/ai/runs/{run_id}/cancel?project_id=` → 200

行为：

| 当前状态 | 结果 |
|---|---|
| `queued` | → `cancelled`（Worker 不再领取） |
| `running` | → `cancel_requested`（Worker 在边界检查后置 `cancelled`） |
| 终态（succeeded/failed/cancelled/timed_out） | 幂等返回当前状态，不报错 |
| 跨项目 / 无 `ai:run:cancel` | 403 |
| Run 不存在 | 404 |

同时同步底层 `TaskRun`（`queued→cancelled`、`running→cancel_requested`）并记录 `cancel_requested_at`。

**限制**：已发出的模型请求/外部副作用无法保证即时中断；取消是协作式边界检查，不承诺强杀。

### 5.5 事件流 `GET /api/v1/ai/runs/{run_id}/events?project_id=&after=0` → `text/event-stream`

SSE 帧：

```
event: run.started
id: 1
data: {"run_id":"...","seq":1,"type":"run.started","data":{"provider":"agno"}}

event: run.completed
id: 2
data: {"run_id":"...","seq":2,"type":"run.completed","data":{"status":"succeeded"}}

event: stream.closed
data: {"run_id":"...","status":"succeeded"}
```

| 事件 | 持久化 | 说明 |
|---|---|---|
| `run.started` | ✅ | 执行开始 |
| `run.completed` | ✅ | 成功完成 |
| `run.failed` | ✅ | 失败（`data.error_code`） |
| `run.cancelled` | ✅ | 取消完成 |
| `run.cancel_requested` | ✅ | 收到取消请求 |
| `model.delta` | ❌ 瞬时 | 模型增量文本（Provider 流式）；**不承诺回放** |
| `stream.closed` | ❌ 哨兵 | 流结束，携带最终状态 |

- `after=N`：从 `seq > N` 续传（断线重连）。
- 无新事件时每 15 秒发一次 `: keep-alive` 注释帧。
- 终态后发送 `stream.closed` 并关闭。
- **不重复执行任务**：SSE 只读持久化状态与事件，执行只由 Worker 完成。
- 跨项目订阅 → **403**（授权在响应头下发前完成）。
- 最终结果以 `GET /runs/{id}` 的 `output` 为准；流式文本未经校验。

## 6. 常见错误码

| 状态 | 场景 |
|---|---|
| 401 | 未携带/无效 token |
| 403 | 无权限、跨项目、非项目所有者 |
| 404 | 资产/能力/资源/Run 不存在 |
| 409 | Capability 未发布即执行 |
| 422 | 配置非法（未知键、脚本类型、SSRF 目标、明文凭据、MCP 任意命令、依赖未发布） |

## 7. 端到端示例

```bash
# 1) 模型资源（凭据引用环境变量）
POST /api/v1/ai/resources
{ "project_id": P, "type": "model_provider", "name": "llm",
  "config": { "model": "deepseek-flash", "base_url": "https://api.deepseek.com", "api_key_env": "LLM_API_KEY" } }

# 2) 导入 Skill
POST /api/v1/ai/assets/import-skill
{ "project_id": P, "name": "boundary-analysis", "skill_content": "# 边界值", "references": {} }

# 3) 创建并发布 Agent（引用 Skill）
POST /api/v1/ai/assets
{ "project_id": P, "type": "agent", "name": "case-agent",
  "config": { "instructions": "输出 JSON 测试用例", "skills": [{ "asset_id": SKILL_ID }] } }
POST /api/v1/ai/assets/{ASSET_ID}/publish?project_id=P {}

# 4) 创建并发布 Capability
POST /api/v1/ai/capabilities
{ "project_id": P, "name": "case-generate", "execution_type": "agent",
  "asset_id": ASSET_ID, "input_schema": {}, "output_schema": {} }
POST /api/v1/ai/capabilities/{CAP_ID}/publish?project_id=P
{ "model_resource_id": RES_ID }

# 5) 提交并流式接收
POST /api/v1/ai/runs
{ "project_id": P, "capability_id": CAP_ID, "provider": "agno", "input": { "requirement": "登录" } }
GET /api/v1/ai/runs/{RUN_ID}/events?project_id=P
GET /api/v1/ai/runs/{RUN_ID}?project_id=P     # 最终结果以此为准
```

## 8. Gate 02 最终验收后的补充约束

### 8.1 SSRF 防护范围（实测）

| 目标 | 结果 |
|---|---|
| `http://127.0.0.1/x` | 422 |
| `http://[::1]/x` | 422 |
| `http://10.1.2.3/x`（RFC1918） | 422 |
| `http://169.254.169.254/...`（云元数据） | 422 |
| `http://metadata.google.internal/x` | 422 |
| `gopher://` / `file://` 等非 HTTP(S) | 422 |
| `http://user:pass@host/`（URL 内嵌凭据） | 422 |
| 302 重定向到元数据地址 | 执行失败（**不跟随重定向**） |
| 执行期 DNS 复核 | 每次执行前重新校验（防 DNS 重绑定） |

### 8.2 MCP 受控注册

- 资源只接受 `{"server": "<注册名>"}`；提交 `command`/`args` → 422。
- 资产中的 `command` 对 MCP 类型仅表示**工具名**，不参与进程启动。
- 发布时从注册表解析真实连接参数写入快照；未注册 server → 发布 422。
- 注册表来源：运维设置环境变量 `VERIX_MCP_SERVERS`（JSON 数组）。

### 8.3 取消语义（实测）

- 排队取消：状态 `cancelled`，`output=null`，`usage=null`，**无 Token 消耗**（未发起模型调用）。
- 运行中取消：`cancel_requested`，Worker 在执行前/后两个边界检查。
- 限制：已发出的模型 HTTP 请求无法保证即时中断；如实记录，不承诺强杀。

### 8.4 结构化输出

- Capability 提供 `output_schema` 时，Provider 强制结构化输出（Agno 用 JSON mode，Direct 用 `json_object` + 系统提示注入 Schema）。
- 最终结果以持久化 Run `output` 为准；`model.delta` 仅为未校验增量文本。

### 8.5 前端接入启动配置

| 项 | 值 |
|---|---|
| 后端基址 | `http://127.0.0.1:8080/api/v1`（经 Nginx 网关） |
| 认证 | `POST /api/v1/identity/login`（HttpOnly refresh cookie + 5 分钟 access token） |
| 模型凭据 | 服务端环境变量 `LLM_API_KEY`（前端不可见，不通过 API 传输） |
| MCP Server | 服务端环境变量 `VERIX_MCP_SERVERS` |
| SSE | `GET /ai/runs/{id}/events`，需 `Accept: text/event-stream`；`EventSource` 无法自定义 header，若前端用 `EventSource` 需后端支持 query token —— **当前仅支持 Bearer header，建议前端用 `fetch` + ReadableStream 或 `@microsoft/fetch-event-source`** |
