# VERIX AI Hub — 后端统一索引

> 最后更新：2026-12-09 · 以实际代码为事实来源
> 验收：Batch 02 82/82 · Batch 03 43/43 · Batch 04 37/37 · Batch 05 54/54 · 收尾专项 15/15 · pytest 96 passed

---

## 1. 快速导航

| 主题 | 文档 |
|---|---|
| 前端接入总索引 | [`FRONTEND_HANDOFF.md`](FRONTEND_HANDOFF.md) |
| 最终后端验收 | [`batch-05/FINAL_BACKEND_ACCEPTANCE.md`](batch-05/FINAL_BACKEND_ACCEPTANCE.md) |
| 业务模块接入 | [`batch-05/BUSINESS_INTEGRATION_GUIDE.md`](batch-05/BUSINESS_INTEGRATION_GUIDE.md) |
| 证据与断言映射 | [`EVIDENCE_MAP.md`](EVIDENCE_MAP.md) |
| 收尾报告（基线/Git 建议） | [`FINAL_CLOSEOUT.md`](FINAL_CLOSEOUT.md) |
| Batch 02 设计 / API | [`batch-02/DESIGN.md`](batch-02/DESIGN.md) · [`batch-02/API.md`](batch-02/API.md) |
| Batch 03 设计 / API | [`batch-03/DESIGN.md`](batch-03/DESIGN.md) · [`batch-03/API.md`](batch-03/API.md) |
| Batch 04 设计 / API | [`batch-04/DESIGN.md`](batch-04/DESIGN.md) · [`batch-04/API.md`](batch-04/API.md) |
| Batch 05 设计 / API | [`batch-05/DESIGN.md`](batch-05/DESIGN.md) · [`batch-05/API.md`](batch-05/API.md) |

---

## 2. 最终架构

```
业务模块（未来）/ 前端
        │
        ▼
┌──────────────────────────────────────────────────────────────┐
│ API 层（FastAPI，模块清单注册）                                │
│  /ai/*            Batch 02  资产/能力/资源/Run/SSE            │
│  /ai/builder/*    Batch 03  工作空间/会话/构建/证据            │
│  /ai/integration/*Batch 04  Scene/Binding/候选/反馈/溯源       │
│  /ai/eval/*       Batch 05  Dataset/Evaluator/Experiment/Gate │
└───────────────────────────┬──────────────────────────────────┘
                            │ RBAC + 项目归属 + 审计
        ┌───────────────────┼────────────────────┐
        ▼                   ▼                    ▼
   Runtime/Provider    Builder 编排          Integration Service
   (Agno / Direct)     (系统 Agent)          (Scene/Binding/Adopt)
        └───────────────────┼────────────────────┘
                            ▼
      共用持久与执行：ai_runs · ai_run_events · TaskRun · Celery
                      PostgreSQL · Redis · RabbitMQ
```

**单一执行引擎 / 单一调度 / 单一事件协议 / 单一权限系统**，无第二套。

---

## 3. 六类 AI 资产与 Capability

| 资产 | 说明 | 关键约束 |
|---|---|---|
| `agent` | 指令 + Skill/Tool 依赖 + 模型 | 必须提供 `instructions` |
| `skill` | 技能说明 + 引用文件 | 路径经 `safe_skill_path` 校验 |
| `tool` | native / http / mcp | 脚本类型一律拒绝；HTTP 过 SSRF 校验 |
| `workflow` | 有序节点 | 节点指令非空 |
| `prompt` | 模板 | 模板非空 |
| `knowledge_base` | 知识库定义（非 RAG 平台） | source_type/source_ref |

**Capability**：可执行契约 = 资产 + execution_type + input/output schema + 模型资源。
发布时冻结 `asset_version` + 依赖版本（skills/tools/mcp）+ `model_resource_id`，
生成不可变 `ai_capability_versions` 快照。发布后版本永久不可变。

---

## 4. Resource Center

| 类型 | 用途 | 安全 |
|---|---|---|
| `model_provider` | 模型端点 + `api_key_env` | 只存环境变量名，不存明文 |
| `http_connection` | 外部 HTTP 目标 | URL 经 SSRF 校验，`follow_redirects=False` |
| `mcp_connection` | MCP Server 引用 | 仅接受已注册 server，拒绝任意 `command/args` |

私有网络访问需 `ai:network:private` 权限。

---

## 5. Runtime Provider

| Provider | 说明 |
|---|---|
| `agno`（默认） | Agno Agent 进程内执行，支持 tools/skills/结构化输出 |
| `direct` | 直接 LLM 调用，无工具编排 |

`ProviderCapabilities` 声明能力，`PROVIDERS` 注册表可扩展。
执行统一入口：`ExecutionRequest` → `ExecutionResult`。

---

## 6. AI Builder

- 内置系统 Agent `verix-ai-builder`（非资产，指令为代码常量）。
- 14 个受控 Tool：搜索/读取/资源/依赖/草稿创建修改/复制/Skill 文件/能力草稿/校验/调试/查询/发布准备。
- **不提供** publish / cancel / 资源写入 / 任意 SQL。
- 预算：Tool 调用 24、墙钟 240s、草稿写入 40、调试 3。
- 模型：项目 `builder-model` 资源 > `VERIX_BUILDER_*` > 平台 `LLM_*`。
- 调试内联执行（独立 `ai_runs`），避免单 Worker 自等待死锁。

---

## 7. Business Integration

- **Scene**：代码受控注册的业务契约（非 AI 资产），含 input/output schema、风险等级、采用模式。
- **Binding**：项目级 Scene→已发布 Capability，契约兼容性保守校验，`revision` 递增。
- **Context Provider**：按 Scene 读取授权业务数据；无提供者且有业务上下文要求 → 拒绝执行。
- **Business Tool**：R0/R1 允许，R2/R3 注册即拒绝（审批机制未就绪）。
- **Output Mapping**：声明式 `items_path` + `field_map`，无代码生成。
- **Adoption**：调用业务 Saver → `ai_business_links`；幂等；业务未就绪返回 409。
- **Feedback / Trace**：BFB 反馈 + 按业务对象反查 Run/版本/采用。

---

## 8. Quality & Observability

| 能力 | 实现 |
|---|---|
| Dataset | 版本化；发布后不可改；从 Run 导入为待审核样本 |
| Evaluator | schema / rule / reference / llm_judge / human |
| Experiment | 锁定 capability+dataset+evaluator；预算夹紧；取消；部分失败 |
| Result | 8 种状态区分执行/契约/质量/评测器/未执行/待人工 |
| Regression | 同数据集 + 同评测器签名才允许比较 |
| Quality Gate | 指纹绑定草稿/依赖/模型/策略版本；覆盖度校验；人工评价门禁 |
| Observability | 全量聚合统计；Token 未知为 null；成本 unknown |

---

## 9. 数据模型与迁移

| 迁移 | 内容 |
|---|---|
| `0001`—`0011` | 平台基础（identity/projects/tasks/audit/system） |
| `0012_ai_hub` | 资产、版本、能力、资源 |
| `0013_ai_run_events` | Run 事件表 |
| `0014_ai_network_permission` | 私网权限 |
| `0015_ai_builder` | 工作空间、会话、Builder Run、发布计划 |
| `0016_ai_business_integration` | 绑定、候选、业务链接、反馈 |
| `0017_ai_evaluation` | 数据集、样本、评测器、实验、结果、策略、检查 |
| `0018_ai_human_review` | 人工评价字段 + `ai:eval:review` |

业务编号前缀：`USR/ROL/RUN/PRJ/AST/CAP/RES/AIR/WSP/ABR/ABP/BCN/BFB/DS/EVL/EXP/QPL`。

---

## 10. RBAC 权限清单（AI Hub 相关）

| 权限 | 用途 |
|---|---|
| `ai:asset:read` / `ai:asset:write` | 资产读写 |
| `ai:capability:read` / `ai:capability:publish` | 能力读取/发布 |
| `ai:resource:read` / `ai:resource:write` | 资源读写 |
| `ai:run:read` / `ai:run:submit` / `ai:run:cancel` | 运行读/提交/取消 |
| `ai:network:private` | 允许私有网络目标 |
| `ai:builder:use` | 使用 Builder |
| `ai:scene:read` / `ai:scene:bind` / `ai:scene:execute` | 场景读/绑定/执行 |
| `ai:candidate:read` / `ai:candidate:adopt` | 候选读/采用 |
| `ai:feedback:write` | 业务反馈 |
| `ai:eval:read` / `ai:eval:write` / `ai:eval:run` / `ai:eval:review` | 评测 |
| `ai:quality:read` / `ai:quality:manage` | 质量门禁 |

---

## 11. 安全约束（始终有效）

1. 凭据只以 `api_key_env` 引用，任何响应不含明文。
2. SSRF：私网/回环/链路本地/云元数据/localhost 别名一律拒绝，执行期 DNS 复解析，不跟随重定向。
3. MCP：仅受控注册表；拒绝任意 `command/args`。
4. 脚本类 Tool：创建即 422。
5. 私有网络需 `ai:network:private`。
6. 正式版本不可变；依赖由快照锁定。
7. Builder 工具面无发布能力。
8. 质量门禁：无证据/评测器失败/覆盖不足/指纹不匹配/策略版本不匹配一律拒绝。
9. 跨项目访问一律 403；撤权实时生效。
10. 测试夹具不进正式运行。

---

## 12. 本地启动与配置

```bash
# 依赖
uv sync --locked

# 数据库
cd apps/backend && ../../.venv/bin/alembic -c alembic.ini upgrade head

# API
uv run --package verix uvicorn verix.main:app --reload   # 或项目既有启动脚本

# Worker + Beat
celery --app=verix.workers.celery_app:app worker --pool=solo -Q maintenance,health
celery --app=verix.workers.celery_app:app beat
```

关键环境变量：

| 变量 | 说明 |
|---|---|
| `LLM_MODEL` / `LLM_BASE_URL` / `LLM_API_KEY` | 平台模型 |
| `VERIX_BUILDER_MODEL` / `_BASE_URL` / `_API_KEY_ENV` | Builder 专用模型 |
| `VERIX_JUDGE_MODEL` / `_BASE_URL` / `_API_KEY_ENV` | LLM Judge 专用模型 |
| `VERIX_MCP_SERVERS` | 受控 MCP 注册表（JSON） |
| `VERIX_DB_*` / `VERIX_REDIS_*` / `VERIX_AMQP_*` | 基础设施 |

---

## 13. 验收结果

| 批次 | 断言 | 结果 |
|---|---|---|
| Batch 02 | 82 | PASS |
| Batch 03 | 43 | PASS |
| Batch 04（核心） | 37 | PASS |
| Batch 05 | 54 | PASS |
| 收尾专项 | 15 | PASS |
| **合计** | **231** | **231 PASS** |

自动化：`pytest 96 passed` · `pyright 0 errors` · `import-linter 13 kept` ·
`ruff`/`format` 通过 · `alembic` 空库+现有库无漂移 · `pip-audit` 无漏洞。

---

## 14. 已知限制

1. 真实业务集成 **BLOCKED**（无需求/用例/接口测试模块）。
2. 前端未开发（Batch 02-F 未授权）。
3. 成本为 unknown（无可靠价格源，不硬编码估算）。
4. 人工评价仅后端能力，无审核 UI/流程引擎。
5. 事件保留上限 500（关键事件不受限）。
6. Builder 内联 Debug 受 240s 墙钟约束。
7. 单 Worker 执行，评测并发受部署并发度限制。
8. SSRF 存在毫秒级 TOCTOU 窗口（已用发布校验+执行复核+不跟随重定向缓解）。

---

## 15. 延期事项

- AI Hub 前端
- 真实业务模块（需求 / 测试用例 / 接口测试）
- 完整 RAG / 向量数据库
- OpenSandbox / 不可信代码执行
- 第三方 AI 生态 / External Runtime / 对外 MCP Server
- 独立观测微服务
- 模型训练与微调
- 无人监督自动发布

---

## 16. 后续业务接入

见 [`batch-05/BUSINESS_INTEGRATION_GUIDE.md`](batch-05/BUSINESS_INTEGRATION_GUIDE.md)：
Scene 声明 → Context Provider → BusinessOutputSaver → 绑定 → 执行 → 采用 → 反馈，
附验收清单与不可做事项清单。