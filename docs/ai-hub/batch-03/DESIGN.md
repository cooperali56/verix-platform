# Batch 03 — AI Builder 设计与数据模型

> 状态：已实施 | 日期：2026-12-09

## 1. 总体架构

```
API 层  /api/v1/ai/builder/*
   │  Workspace / Message / Run / Plan / SSE
   ▼
Builder 编排（builder.py）
   │  系统 Agent + 平台系统指令 + 受控 Tool 集合 + 预算限制
   ▼
Builder Tools（builder_tools.py）—— 唯一写入通道
   │  同步工具 → run_coroutine_threadsafe → 主事件循环 → 领域服务
   ▼
既有领域服务：AssetService / CapabilityService / ResourceService / Runtime / TaskRun / Audit
```

**不新增**：Agent Engine、微服务、消息队列、事件协议、发布通道。

## 2. 为什么是「同步工具 + 主循环回调」

- Agno 同步 Agent（`agent.run`）只接受同步工具；实测其 `arun` 路径对异步工具报
  `'bool' object is not callable`。
- 领域服务是异步的。方案：Tool 为同步函数，内部用
  `asyncio.run_coroutine_threadsafe(..., loop).result(timeout=120)` 把调用投递回
  Builder Run 所在的主事件循环。
- Builder 的 Agent 调用运行在 `asyncio.to_thread`，因此主循环空闲，可执行这些协程，
  **不会自锁**；也不用跨线程新建事件循环或数据库连接。

## 3. 系统 Agent 与模型策略

| 项 | 设计 |
|---|---|
| 身份 | 平台内置系统 Agent `verix-ai-builder`，非资产、不可被用户编辑 |
| 指令 | `BUILDER_SYSTEM_INSTRUCTIONS` 代码常量，用户不可覆盖 |
| 工具面 | 代码注册的 14 个受控 Tool（见 §5），模型只能调用这些 |
| 模型 | 独立 Model Profile，与被创建资产解耦 |
| 预算 | `tool_call_limit=24`、墙钟 240s、草稿写入 40 次、调试 3 次 |

模型解析顺序：
1. 项目内 `model_provider` 资源（名称 `builder-model`，启用）→ 支持按项目独立配置；
2. 环境变量 `VERIX_BUILDER_MODEL` / `VERIX_BUILDER_BASE_URL` / `VERIX_BUILDER_API_KEY_ENV`；
3. 回退平台 `LLM_MODEL` / `LLM_BASE_URL` / `LLM_API_KEY`。

凭据只通过环境变量名解析，资产与 API 中不出现明文。

## 4. 数据模型（新增 5 表，1 表扩展）

| 表 | 作用 | 必要性 |
|---|---|---|
| `ai_builder_workspaces` | 工作空间锚点（WSP） | 会话、资产集合、计划需要稳定归属与权限边界 |
| `ai_builder_workspace_assets` | 工作资产集合 | 重新打开工作空间需恢复"当前在改哪些资产" |
| `ai_builder_messages` | 多轮会话消息 | 刷新/重连后恢复对话；瞬时聊天不可作为事实来源 |
| `ai_builder_runs` | Builder Run（ABR） | 独立标识、状态、用量与 Debug 关联 |
| `ai_builder_plans` | 发布计划（ABP） | 绑定草稿修订与依赖版本的不可变快照 |
| `ai_run_events.builder_run_id` | 事件归属扩展 | 复用同一事件协议，不新增第二套 |

**事实来源划分**：

| 对象 | 事实来源 |
|---|---|
| 工作空间/消息/计划 | VERIX 表（本批新增） |
| 资产与版本 | `ai_assets` / `ai_asset_versions`（Batch 02） |
| Builder Run 状态 | `ai_builder_runs`；TaskRun 只承载调度 |
| 运行事件 | `ai_run_events`（按 `run_id` 或 `builder_run_id` 二选一） |
| Debug Run | `ai_runs`（独立 ID/状态），`ai_builder_runs.debug_run_ids` 记录关联 |
| 模型会话上下文 | 不使用 Agno Session 持久化（避免双写）；多轮上下文由 `ai_builder_messages` 提供 |

## 5. Builder Tools（14 个，全部经领域服务）

| 分类 | 工具 | 关键约束 |
|---|---|---|
| 查询 | `search_assets` | 仅当前项目 |
| 查询 | `get_asset` | 只读，返回配置与版本 |
| 查询 | `list_resources` | 只返回元数据，无凭据 |
| 查询 | `get_dependencies` | 正向依赖 + 反向引用（来自已发布快照） |
| 查询 | `list_workspace_assets` | 当前工作集合 |
| 构建 | `create_asset_draft` | 白名单校验；脚本类型拒绝 |
| 构建 | `update_asset_draft` | 乐观并发 `expected_version` |
| 构建 | `clone_asset` | 复制为新草稿，不改原资产 |
| 构建 | `edit_skill_file` | `safe_skill_path` 路径校验 |
| 构建 | `create_capability_draft` | 执行类型受限；不发布 |
| 验证 | `validate_asset` | 配置 + 依赖发布状态 |
| 调试 | `debug_run` | 最多 3 次；内联执行避免 Worker 死锁 |
| 调试 | `get_run` | 真实状态与结果 |
| 发布准备 | `prepare_release` | 生成计划，不调用 publish |

**未暴露**：`publish_*`、`cancel_run`、资源写入、会话写、任意 SQL/命令。

## 6. 调试执行与死锁规避

- `debug_run` **内联**执行（不另建 TaskRun），因为单 Worker 内同步等待自身子任务会死锁；
- 仍创建独立 `ai_runs` 记录（真实 ID/状态/输出/用量）与 `debug.linked` 事件；
- 上限 3 次，超出返回 `调试执行次数已达上限`；
- 调试运行同样走已发布 Capability 快照 → 继承正式权限、网络与风险评估。

## 7. 发布计划与失效

- 计划锁定：capability、next_version、asset 版本、依赖版本、指纹（SHA-256）。
- 资产未发布 → `required_actions: ["publish_asset:<id>"]`，计划仍 `ready`（用户待办）。
- 依赖未发布/缺失 → 结构性问题，计划 `stale`。
- 任何草稿写入（创建/修改/复制/编辑 Skill 文件）后，工作空间内既有 `ready` 计划立即置 `stale`。
- 正式发布仍由用户调用既有 `POST /ai/capabilities/{id}/publish`，该接口实时重算依赖，
  因此**过期计划无法被用于发布**。

## 8. 事件契约（复用 Batch 02 协议）

| 事件 | 持久化 | 说明 |
|---|---|---|
| `run.created` / `run.started` | ✅ | Builder Run 生命周期 |
| `asset.created` / `asset.updated` / `asset.cloned` | ✅ | 关键资产操作 |
| `validation.completed` | ✅（预留） | 校验结果 |
| `debug.linked` | ✅ | Debug Run 关联 |
| `plan.ready` | ✅ | 发布计划生成 |
| `run.completed` / `run.failed` / `run.cancelled` / `run.cancel_requested` | ✅ | 终态与取消 |
| `model.delta` | ❌ 瞬时 | 不承诺回放 |

**保留策略**：`EVENT_RETENTION_LIMIT=500`，但 `CRITICAL_EVENT_TYPES`（含全部资产操作、
校验、计划与终态）超限仍入库，长任务不会静默丢失关键状态。

## 9. 并发与冲突

- 草稿写入使用 `expected_version` 乐观并发；不匹配返回 `version_conflict` 并提示重新读取。
- 不使用最后写入覆盖；不使用悲观锁阻塞。
- 正式版本永不修改；所有写入生成新 draft 版本。

## 10. 安全边界

| 风险 | 控制 |
|---|---|
| 模型伪造身份/项目 | 全部 Tool 闭包绑定可信 `BuilderContext`，模型无 user_id/project_id 参数 |
| 越权创建/修改 | 复用 AssetService + 项目归属校验 |
| 直接发布 | Tool 面不含 publish；计划仅供用户确认 |
| 凭据泄漏 | 资源仅存 `api_key_env`；Builder 模型凭据来自环境变量 |
| 脚本执行 | `tool_type=script` 在创建即拒绝 |
| 任意 MCP 命令 | 受控注册表，Builder 无资源写入 Tool |
| 无限自我复制 | 草稿写入 40 次上限 + Tool 调用 24 次 + 墙钟 240s |
| 取消后继续写 | Worker 在 Run 结束边界检查 `cancel_requested`，取消后不落成功态 |