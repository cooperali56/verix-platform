# ADR — AI Hub Runtime 技术选型与可插拔边界

> 状态：Proposed（Batch 01 PoC 验证后，待用户验收）
> 日期：2026-12-09
> 关联：[技术选型基线](../01_TECHNICAL_SELECTION.md) · [架构基线](../00_ARCHITECTURE_BASELINE.md)

## 1. Context（背景）

VERIX AI Hub 需要一个主 AI 框架承担 Agent/Workflow/Skill/Tool/模型适配，以及一个安全执行项目承担不可信代码隔离。约束为 Open Source First / Minimal Code / Pluggable / Backend First，且必须复用 VERIX 已有的认证、RBAC、项目隔离、异步任务与审计基础设施。

仓库核实结果（见 `REPOSITORY_AUDIT.md`）：VERIX 后端为 **Python 3.12 + FastAPI + SQLAlchemy 2 (async) + Celery + RabbitMQ + Redis + PostgreSQL**，已具备 identity（JWT/RBAC）、projects（owner 隔离）、tasks（TaskRun 状态机）、audit 四个可复用模块。**后端为 Python，使 Agno（Python）可直接进程内嵌入，无需跨语言桥接或独立 AgentOS 服务。**

Batch 01 实测锁定版本：`agno==3.3.2`（Apache-2.0）、`opensandbox==1.3.0` / `opensandbox-server==1.3.0`（Apache-2.0）。

## 2. Decision（决策）

### 2.1 Agno SDK 进程内嵌入（而非 AgentOS 独立服务）

- **采用** Agno SDK（`agno.agent.Agent` / `agno.workflow.Workflow` / `agno.skills` / `agno.tools` / `agno.models` / `agno.db`）作为 Provider 进程内嵌入 VERIX 后端。
- **不采用** AgentOS（`agno.os`，Agno 内置的独立 FastAPI 服务）作为部署单元。

理由（实测）：

1. AgentOS 自带完整第二套体系：JWT 认证、RBAC/FGA 授权、组件/资产 REST、Run/Session 持久化、评测、审批、任务队列、调度（见 `agno.os.authz`、`agno.os.routers.*`）。这与 VERIX 已有 identity/projects/tasks/audit **重复**，违反 Minimal Code 与"复用 VERIX 现有认证/授权/DB/任务"约束。
2. Agno SDK 的 Components 能力（`Agent.save(db, stage="draft"/"published")` + `Agent.load(id, version=N, published_only=…)` + `current_version` 指针 + `Registry`）已覆盖动态资产、版本锁定、草稿隔离，**无需 AgentOS 的 REST 层**。
3. 嵌入保持 VERIX 掌握资产 ID/版本、授权、Run 生命周期的最终事实来源；Agno 仅承担执行，符合"业务代码不引入框架专有对象"。

### 2.2 复用 Agno 原生组件版本机制（不自研资产版本）

P02/P08 实测：`save(stage="draft"/"published")` 生成递增版本，`load(version=N)` 精确加载，`published_only=True` 走 `current_version` 指针，未发布草稿不落入正式路径，重启后可查询（SQLite 持久化）。**直接复用，不自建资产版本表。**

### 2.3 复用 Agno Skills / Tools / MCP（函数工具经 Registry 还原）

P03/P04 实测：`agno.skills.LocalSkills` 解析标准 SKILL.md（frontmatter + 正文 + references/scripts + allowed-tools），两 Agent 引用同一 Skill；`@tool` 自动生成 Pydantic 参数 Schema，`MCPTools`（stdio/sse/http）发现并调用内部 MCP 工具。**函数工具实现不随快照持久化，需 `Registry` 运行时还原（能力边界已记录）。**

### 2.4 复用 VERIX 现有异步任务与权限（不引入框架自带任务/授权）

P07/P09 实测：VERIX `TaskRun` 状态机（幂等键唯一约束、lease 恢复、取消、超时、重试）与 RBAC/项目隔离均真实可用。**Agno 框架内的任务队列/授权层不启用，统一由 VERIX 治理。**

### 2.5 OpenSandbox 条件采用（待隔离后端与镜像网络验证）

OpenSandbox 服务端（`opensandbox-server`）已在本机部署成功并返回 healthy，Docker 后端带 `drop_capabilities` + `no_new_privileges` + `pids_limit` 加固。但**未完成沙箱实际隔离验证**（Docker 镜像拉取网络阻塞），且默认 Docker 后端未启用 gVisor/Firecracker 等更强隔离。**正式采用前需完成 P10 隔离断言并明确隔离后端。**

## 3. Consequences（后果）

### 正面

- 后端为 Python，Agno 直接嵌入，零跨语言成本、零第二套服务拓扑。
- 资产版本/发布、Skill、Tool/MCP、Workflow、结构化输出、持久化全部为原生配置/API，手写胶水极少。
- 权限、异步、审计复用 VERIX 现有模块，不重复建设。

### 负面 / 需治理

- **函数工具序列化依赖 `agent.model` 非空**（`parse_tools` 需要模型推断 Schema）；工具实现经 `Registry` 还原，无 Registry 时工具不可执行（这是安全边界，也是约束）。
- Agno 3.3.2 为较新大版本，部分 API 存在边缘问题（如 `MCPTools(command=list)` 命名 bug，需用 `server_params` 规避）。
- AgentOS 自带的第二套认证/授权若误启用会造成双写与治理冲突，必须显式禁止。
- 真实模型凭据缺失，P01/P05/P12 未验证，**不可据此宣称模型调用/Provider 替换/AI Builder 闭环通过**。

## 4. 建议与 Gate 条件

- **建议：CONDITIONAL（条件采用）**。
- 进入 Batch 02 前必须解除：
  1. 提供授权模型凭据（OpenAI 兼容 API key 或本地 Ollama/兼容端点），补跑 P01/P05/P12。
  2. 恢复 Docker 镜像拉取网络，补跑 P10 隔离断言，并明确隔离后端（默认 Docker 加固 vs gVisor/Firecracker）。
  3. 确认 BIZ-01 业务模块（测试用例管理/需求/API 测试执行）现状，规划 Batch 04 的契约级验证或真实集成。

## 5. 备选方案

| 备选 | 何时启用 |
|---|---|
| AgentOS 内部服务 | 若未来需要独立执行 Worker/AgentOS 服务、或跨语言消费（TS 前端直连）时，复用 Agno 同仓库的 `agno.os`，但需先解决与 VERIX 认证/授权/DB 的映射。 |
| Mastra（TS） | 若未来执行侧需要与前端同栈、或 Python 嵌入被否决时。需核查企业组件许可。 |
| LangChain/LangGraph/Deep Agents | Python 备选；治理代码更多，仅在 Agno 关键缺口无法薄适配时评估。 |

## 6. Batch 01-R 补充验证结论（2026-12-09）

### 6.1 依赖安全定版（R08）

- `pip-audit`（OSV）扫描 agno 3.3.2 + 全部 126 个传递依赖 → **No known vulnerabilities found**。
- **`agno[os]` extra 生产环境剔除**：AgentOS 独立服务依赖 fastapi/uvicorn/python-multipart/jsonschema/websockets/PyJWT/opentelemetry-sdk，与 VERIX 已有 FastAPI/Uvicorn/PyJWT 完全重复。采用 SDK 嵌入时只需 `agno[openai]`（模型）+ `agno[mcp]`（内部 MCP）+ `agno[postgres]`（持久化，与 VERIX 已有 psycopg 协调版本）。
- 许可证复核：agno/opensandbox/opensandbox-server/fastmcp/openai 均为 Apache-2.0，mcp 为 MIT，无企业/多租户附加条款触发点。

### 6.2 完整异步链路验证（R04，真实 Worker 集成）

复用 VERIX Celery + RabbitMQ + Redis + TaskRun，在隔离环境启动**真实 Worker + Beat**（`celery worker --queues=maintenance,health` + `celery beat` DatabaseScheduler），验证完整链路：提交 → Beat 队列分发（RabbitMQ）→ Worker 执行 → 状态持久化（succeeded）→ 幂等 → 取消 → Worker 中断恢复（stale lease 任务被 `_recover` 重试，attempt_count 增加后闭环 succeeded）。**非 TaskRun 状态机模拟，是真实队列 + Worker 集成。** 结论：AI Hub 异步执行直接复用 VERIX 现有任务设施。

### 6.3 PostgreSQL 持久化与依赖版本边界（R05）

- Agno 组件（Agent 定义 + tools schema 引用）可在 **PostgreSQL** 持久化（`PostgresDb`），草稿/发布/`version=N` 精确加载均验证通过。
- **能力边界（实测）**：`Agent.save/load` **不序列化 `skills`**（`agno/agent/_storage.py` 无 skills 序列化逻辑）。因此 Agent 组件版本仅锁定 instructions/tools(schema 引用)/model 标识，**Skill 版本固定须由 VERIX 在 Capability/Release 快照单独记录**（Batch 02 实现），不能将 Agent 版本管理等同于全部依赖版本锁定。
- 函数工具实现不随快照持久化，需 `Registry` 运行时还原（无 Registry 时 entrypoint=None，安全边界）。
- 真实执行路径复用 VERIX RBAC：任务提交入口 `Rbac.mutation(token, TASK_SUBMIT)` 对有权限 token 放行、无权限 token `Forbidden`（R05 权限集成验证）。

### 6.4 模型与沙箱补验结果（Batch 01-R，2026-12-09）

- **R01 真实模型 PASS（7/7）**：DeepSeek（`deepseek-flash` @ OpenAI 兼容端点）真实调用、Agent 执行、Tool Calling（23+41=64）、`output_schema`+`structured_outputs` 结构化输出（返回 Pydantic `TestCase`）、模型异常可观测（RunOutput 记录 error 不崩溃）、流式响应（6 chunks）。
- **R02 AI 创建 AI PASS（4/4）**：Builder Agent 经 Tool Calling 实际搜索复用已有 Skill 并调用 `create_agent_draft` 工具持久化 Agent 草稿（可 load、instructions 正确），草稿未发布（published_only 不可见），Builder 无发布工具。
- **R06 评测观测 PASS（7/7）**：RunMetrics 记录 Token（in/out/total）与耗时，发布门禁正例放行/负例阻断，异常 Run 可观测，Agent 配置序列化不含 API key 原文。
- **R07 Provider 替换 PASS（5/5）**：Agno Provider 与 Direct LLM Provider（openai SDK，不经 Agno）同 `TestCase` 契约、同 `execute_capability(provider, input)` 入口、配置切换、异常统一传播，业务侧不依赖 Agno 类型。
- **R03 OpenSandbox 沙箱 PARTIAL**：Docker 代理配置后镜像拉取恢复，部署 server 成功；**容器级隔离 8 项 PASS**（独立文件工作空间、跨任务文件隔离、宿主路径隔离、Docker Socket 不可访问、非特权 uid=1000、命令超时、凭据不泄露、destroy 清理）；**边界**：网络默认可达外网（需 egress 策略才拒绝，未验证）、CPU/内存/进程数限制未显式验证、`isolation`（userns 文件系统隔离）当前宿主机**不可用**（内核禁止非特权 userns，`available=False`）。

### 6.5 更新后的建议（Batch 01-R）

- **建议维持 CONDITIONAL**，剩余未闭合项：
  1. **P10 沙箱隔离等级未完全验证**：容器级隔离已过，但网络默认拒绝（egress 策略）、CPU/内存/进程数限制未验证；userns/microVM 强隔离当前宿主机不可用。需用户决策隔离等级（容器级 vs microVM）。
  2. **BIZ-01 业务模块缺失**（延期至 Batch 04）。
- 若用户接受**容器级隔离**（默认 Docker + egress 策略 + 资源限制），补齐网络拒绝与资源限制断言后 P10 可视为通过，技术准入可 **ADOPT**（BIZ-01 单独延期）；若要求 microVM 强隔离，则 P10 维持 BLOCKED，技术准入维持 CONDITIONAL。

## 7. Batch 02 实施后的 ADR 更新（2026-12-09）

### 7.1 正式采用结论：ADOPT（SDK 进程内嵌入）

Batch 02 已按本 ADR 落地，并验证了以下关键决策的正确性：

| 决策 | Batch 02 验证结果 |
|---|---|
| Agno SDK 进程内嵌入，不部署 AgentOS | **已实施**：`modules/ai_hub/providers.py` 直接调用 `agno.agent` / `agno.workflow` / `agno.tools` / `agno.models`，无独立服务 |
| 不引入 `agno[os]` | **已确认**：生产依赖仅 `agno[openai,mcp]`；`agno.os` 依赖的 FastAPI/PyJWT 等由 VERIX 提供，无重复安装 |
| 复用 Agno 组件能力，不自研执行引擎 | **已实施**：Agent/Workflow/Tool 全部走 Agno 原生执行 |
| 不向业务层泄漏 Agno 类型 | **已实施**：`contracts.py` 零 Agno 导入；Import Linter 契约「AI Hub implementation is private」守护 |
| 版本事实来源统一在 VERIX | **已实施**：`ai_assets`/`ai_asset_versions` 为唯一版本源，Agno 不承担版本存储（避免双重版本管理） |
| 复用 VERIX 认证/权限/任务/审计 | **已实施**：`Rbac` / `ProjectAccess` / `TaskRun` / audit 中间件全部复用，零新调度系统 |
| Provider 可替换 | **已实施**：`RuntimeProvider` 协议 + `AgnoProvider` / `DirectProvider` 双实现，`provider` 字段切换 |

### 7.2 实施中新增的能力边界（重要）

1. **Agno 组件快照不序列化 `skills`**（Batch 01-R 已发现，Batch 02 再次确认）。因此 **Skill/Tool 等依赖版本锁定由 VERIX 在 `ai_capability_versions.dependencies` 完成**，不依赖 Agno。这是"不能将 Agent 版本管理等同于全部依赖版本锁定"的直接落地。
2. **Agno 模型报错时把错误文本放入 `content` 且 `RunStatus=ERROR`**。若直接读取 `content` 会误判成功。实现已加入 `_agno_failure()` 判定（识别 `RunStatus` / `error_cause`），并映射为 `agent_error`。后续任何 Agno 升级都必须保留该回归断言。
3. **模型与 HTTP 出站必须 `trust_env=False`**：宿主存在 SOCKS 代理时，OpenAI SDK 默认继承会导致调用失败并可能绕过网络策略。已对所有模型/工具客户端强制禁用环境代理。
4. **Agno `MCPTools(command=[...])` 存在命名缺陷**，必须使用 `StdioServerParameters(server_params=...)`。已在 `_call_mcp_tool` 固化。

### 7.3 沙箱与不可信代码

- OpenSandbox 正式接入**延期**；P10 保持 **PARTIAL**，作为独立安全验收项。
- 当前实现**明确禁止**不可信代码执行：无 `eval`/`exec`/`subprocess`/动态导入；`script` 类型 Tool 在创建与运行两处均被拒绝（422 / `script_execution_denied`）。
- 仅保留 `SandboxProvider` 的合理扩展边界，未创建空壳服务。

### 7.4 最终建议

**Agno SDK 3.3.2 进程内嵌入：ADOPT。**
剩余阻塞仅来自外部：真实模型账户余额（Gate 02 的 4 项 BLOCKED 断言）。该阻塞不影响技术选型结论，但影响 Gate 02 放行。
