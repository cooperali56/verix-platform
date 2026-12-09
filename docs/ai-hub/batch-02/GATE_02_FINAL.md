# Batch 02 — Gate 02 最终验收报告

> 日期：2026-12-09 · 模型服务已恢复，执行最终集中验收
> **验收断言：82 条 → 82 PASS / 0 BLOCKED / 0 FAIL**
> **Gate 02：PASS**

---

## 1. 验收总览

| 验收集 | 断言 | 结果 |
|---|---|---|
| `gate02_e2e.py`（原 23 项主验收） | 23 | **PASS 23** |
| `gate02_final_model.py`（模型专项） | 10 | **PASS 10** |
| `gate02_final_security.py`（安全确认） | 16 | **PASS 16** |
| `gate02_supplement.py`（HTTP/MCP/Skill） | 6 | **PASS 6** |
| `gate02r_cancel_stream.py`（取消/SSE） | 15 | **PASS 15** |
| `gate02r_r04_completeness.py`（完整性） | 12 | **PASS 12** |
| **合计** | **82** | **82 PASS / 0 BLOCKED / 0 FAIL** |

---

## 2. 真实模型验证（已解除原 4 项阻塞）

模型服务恢复：`POST /chat/completions → 200`，真实返回内容与 usage。

| 验证项 | 结果 | 证据 |
|---|---|---|
| Agno Agent 真实模型执行 | **PASS** | `status=succeeded`，`duration_ms=2168` |
| Skill 实际加载及复用 | **PASS** | 引用 Skill 的 Agent 产出 `title/steps/expected`；快照 `skills[0].version=2` |
| 真实 Tool Calling | **PASS** | 模型调用原生 `add` 工具，输出 `{'result': 42}`（19+23） |
| 结构化输出符合 Capability Schema | **PASS** | 输出键恰为 `expected/steps/title` |
| Token 用量 | **PASS** | Agno `input_tokens=184, output_tokens=219`；Direct `input=152, output=965` |
| Direct LLM Provider | **PASS** | `provider=direct`，`status=succeeded` |
| 两 Provider 同契约同版本 | **PASS** | 共用 `capability_version`，同 `TestCase` 契约 |
| 基础 Workflow 真实执行 | **PASS** | 两节点含模型调用，`status=succeeded`，事件 `run.started → run.completed` |
| SSE 真实 `model.delta` 增量 | **PASS** | 连续 3 个增量块，样本 `'边界值分析'` |
| 流式与最终持久化一致 | **PASS** | 事件序列 `run.started → run.completed → stream.closed`，`stream.closed.status == Run.status == succeeded`，最终输出符合契约 |

### 8.1 期间修复的真实缺陷（3 个）

| 缺陷 | 现象 | 修复 |
|---|---|---|
| 未按 Capability `output_schema` 强制结构化 | 输出 `{'result': '...'}`，不符合契约 | Provider 传入 `output_schema`；Agno 用 **JSON mode**（DeepSeek 不支持 `json_schema` 严格模式） |
| 模型错误被当作成功 | `RunStatus=ERROR` 但 `content` 是错误文本 | `_agno_failure()` 识别 `RunStatus`/`error_cause` → `agent_error` |
| SSE `data` 二次编码 | 客户端收到字符串而非对象 | 传 dict 由 FastAPI 统一序列化 |

---

## 3. 最终安全确认（16/16）

### 3.1 取消边界

| 断言 | 结果 |
|---|---|
| 排队任务取消后不再产生模型调用与产出 | **PASS**（`cancelled`，`output=null`） |
| 取消不产生 Token 消耗 | **PASS**（`usage=null`） |
| 运行中取消 → `cancel_requested`，Worker 边界检查 | **PASS** |
| 已发出的外部操作无法保证即时中断 | **如实记录**：协作式取消，不承诺强杀外部 HTTP 副作用 |

### 3.2 SSRF 防护

| 目标 | 结果 |
|---|---|
| 云元数据 `169.254.169.254` | 422 |
| 回环 `127.0.0.1` / `[::1]` | 422 |
| 内网 RFC1918 `10.1.2.3` | 422 |
| 云厂商元数据域名 `metadata.google.internal` | 422 |
| 非 HTTP(S)（gopher/file） | 422 |
| URL 内嵌凭据 | 422 |
| 302 重定向到元数据 | **执行失败，不跟随**（`follow_redirects=False`） |
| DNS 重绑定 | **执行前重新解析校验**（`validate_http_url` 在每次执行前调用） |

> 已知残余风险：校验与真实连接之间存在极小的 TOCTOU 窗口，攻击者若能在毫秒级控制 DNS 仍可能命中；已通过"发布时校验 + 执行时复核 + 不跟随重定向"降低，未做 IP 层固定连接。

### 3.3 `allow_private_network` 权限门控

| 断言 | 结果 |
|---|---|
| 无 `ai:network:private` 时配置内网地址 | **403**（修复前为 201，属真实缺陷） |
| 持有该权限时可配置 | 201 |
| 该权限默认仅超级管理员 | 是（迁移 0014 只授予 `super-admin`） |

### 3.4 MCP 受控注册不可绕过

| 断言 | 结果 |
|---|---|
| 资源提交 `command`/`args` | 422 |
| 未注册 server 名 | 422 |
| 资产配置注入 `command="/bin/sh -c id"` | 仅作**工具名**，无进程启动能力；发布时因 server 未注册 → 422 |
| 快照中的连接参数来源 | 仅来自运维注册表（`VERIX_MCP_SERVERS`） |

### 3.5 其他

| 断言 | 结果 |
|---|---|
| API 响应不泄漏模型凭据 | PASS |
| 跨项目 Run 查询 | 403 |
| 项目隔离 / 未授权提交 / 未授权取消 | 403 |

---

## 4. API.md 实际接口清单（16 端点 / 10 权限）

| 方法 | 路径 | 权限 |
|---|---|---|
| POST / GET | `/api/v1/ai/assets` | ai:asset:write / read |
| GET | `/api/v1/ai/assets/{id}` | ai:asset:read |
| PUT | `/api/v1/ai/assets/{id}/draft` | ai:asset:write |
| POST | `/api/v1/ai/assets/{id}/publish` | ai:asset:write |
| GET | `/api/v1/ai/assets/{id}/versions` | ai:asset:read |
| GET | `/api/v1/ai/assets/{id}/export` | ai:asset:read |
| POST | `/api/v1/ai/assets/import-skill` | ai:asset:write |
| POST | `/api/v1/ai/capabilities` | ai:capability:publish |
| GET | `/api/v1/ai/capabilities/{id}` | ai:capability:read |
| POST | `/api/v1/ai/capabilities/{id}/publish` | ai:capability:publish |
| POST / GET | `/api/v1/ai/resources` | ai:resource:write / read |
| GET | `/api/v1/ai/resources/{id}` | ai:resource:read |
| POST / GET | `/api/v1/ai/runs` | ai:run:submit / read |
| GET | `/api/v1/ai/runs/{id}` | ai:run:read |
| POST | `/api/v1/ai/runs/{id}/cancel` | ai:run:cancel |
| GET | `/api/v1/ai/runs/{id}/events` | ai:run:read |

权限 10 个：`ai:asset:read|write`、`ai:capability:read|publish`、`ai:resource:read|write`、`ai:run:read|submit|cancel`、`ai:network:private`。

详见 [`API.md`](API.md)。

---

## 5. 自动化回归结果

| 检查 | 结果 |
|---|---|
| Ruff check | **PASS**（All checks passed） |
| Ruff format --check | **PASS**（114 files） |
| pytest | **PASS（58 passed）** |
| Pyright strict | **PASS（0 errors）** |
| Import Linter | **PASS（13 contracts kept）** |
| Alembic 空库 → head | **PASS** |
| Alembic 现有库升级至 0014 | **PASS** |
| Alembic schema drift | **PASS**（No new upgrade operations） |
| pip-audit | **PASS**（No known vulnerabilities） |
| 真实 Worker + Beat 集成 | **PASS** |
| 真实模型集成 | **PASS** |
| Cancel + SSE 集成 | **PASS** |

---

## 6. Gate 02 最终结论

**Gate 02：PASS**

| 强制要素 | 结果 |
|---|---|
| 创建资产 → 配置模型/Tool → 创建 Agent → 复用 Skill → 发布 Capability → 正式执行 → 获取结构化产出及 Run 记录 | **PASS** |
| 真实模型 Agent / Direct Provider / Workflow 执行 | **PASS** |
| 流式（SSE model.delta + 生命周期事件）与持久化结果一致 | **PASS** |
| 正式版本稳定、依赖锁定、历史快照隔离 | **PASS** |
| Provider 可替换（契约 + 能力声明） | **PASS** |
| 真实异步任务执行（Worker / 恢复 / 超时） | **PASS** |
| Run 取消（含边界语义与幂等） | **PASS** |
| 权限及项目隔离 | **PASS** |
| 不可信代码 / 任意宿主机命令禁止 | **PASS** |
| SSRF（含重定向、DNS、敏感地址） | **PASS** |
| 未重复建设成熟基础设施 | **PASS** |
| 原有 VERIX 测试通过 | **PASS（58/58）** |

无 BLOCKED、无 FAIL。

---

## 7. Batch 02-F 前端接入包

### 7.1 启动配置

| 项 | 值 |
|---|---|
| API 基址 | `http://127.0.0.1:8080/api/v1` |
| 认证 | `POST /identity/login`；access token 5 分钟，refresh cookie HttpOnly |
| 模型凭据 | 服务端 `LLM_API_KEY`，前端不可见 |
| MCP Server | 服务端 `VERIX_MCP_SERVERS`（JSON 数组） |

### 7.2 前端需要的能力映射

| 前端功能 | 后端接口 |
|---|---|
| 资产列表/详情 | `GET /ai/assets`、`GET /ai/assets/{id}` |
| 资产编辑器（草稿保存） | `PUT /ai/assets/{id}/draft` |
| 资产发布 | `POST /ai/assets/{id}/publish` |
| 版本历史 | `GET /ai/assets/{id}/versions` |
| Skill 导入/导出 | `POST /ai/assets/import-skill`、`GET /ai/assets/{id}/export` |
| 资源管理 | `POST/GET /ai/resources`、`GET /ai/resources/{id}` |
| Capability 配置与发布 | `POST /ai/capabilities`、`POST /ai/capabilities/{id}/publish` |
| 执行 | `POST /ai/runs` |
| 进度/流式 | `GET /ai/runs/{id}/events` |
| 结果 | `GET /ai/runs/{id}`、`GET /ai/runs` |
| 取消 | `POST /ai/runs/{id}/cancel` |

### 7.3 已知限制（前端需处理）

1. **SSE 鉴权仅支持 `Authorization` header** —— 浏览器原生 `EventSource` 不能设 header，需用 `fetch` + `ReadableStream` 或 `@microsoft/fetch-event-source`。
2. `model.delta` 为瞬时事件，断线不可回放；最终结果必须读 `GET /ai/runs/{id}`。
3. 取消是协作式：`cancel_requested` 与 `cancelled` 是两个状态，UI 需分别展示。
4. 事件保留上限 500 条/运行。
5. 列表接口上限 100 条，暂无分页参数。
6. 业务编号（AST/CAP/RES/AIR）可用于展示，UUID 用于请求。

---

## 8. Batch 03 AI Builder 可复用服务与接口

| 复用对象 | 说明 |
|---|---|
| `AssetService.create / save_draft / publish / versions / published_version` | Builder 创建与发布资产 |
| `CapabilityService.publish / published_version` | Builder 准备发布 |
| `ResourceService.get` | Builder 解析模型资源 |
| `providers.PROVIDERS["agno"]` | Builder 自身作为 Agent 执行 |
| `registry` + `native_tools` | 受控 Tool 注册（新增 Builder 工具即注册于此） |
| `domain.validate_asset_config` | 草稿结构校验 |
| `Append_event` / `ai_run_events` | 调试执行过程回放 |
| `TaskRun` + `ai.execute` | 调试执行异步化 |
| API：`POST /ai/assets`、`PUT .../draft`、`POST .../publish` | Builder 的受控系统工具可直接映射 |

**新增即可**：`modules/ai_hub/builder_tools.py` 注册 `search_assets / read_asset / create_asset_draft / update_asset_draft / validate_asset / prepare_release`，全部走现有 Service，不新增表与调度。

**边界**：Builder 只操作草稿；发布需独立权限 `ai:capability:publish` + `ai:asset:write`；不得读取凭据原文。

---

## 9. Git 工作区状态

- 分支 `dev`，HEAD `0e89b4f`（**未变，未提交**）
- 已修改：`main.py`、`permissions.py`、`workers/runtime.py`、`migrations/env.py`、`pyproject.toml`、`uv.lock`、`tests/test_api.py`
- 新增：`modules/ai_hub/`（13 文件）、`workers/ai_tasks.py`、迁移 `0012`/`0013`/`0014`、`tests/test_ai_hub.py`、`docs/ai-hub/`、`poc/`
- 未提交、未推送、未部署；verix-dev 未被破坏

---

## 10. 遗留事项（非阻塞）

| 项 | 状态 |
|---|---|
| Resume / Checkpoint 恢复 | DEFERRED（明示不支持） |
| 事件 500 条上限 | 已知限制 |
| SSRF TOCTOU 毫秒窗口 | 已知残余风险（已三重缓解） |
| AI Builder 对话产品模块 | Batch 03 |
| 业务模块集成 BIZ-01 | Batch 04 |
| 前端 | Batch 02-F |
| OpenSandbox / 不可信代码 | 延期（当前明确禁止执行） |