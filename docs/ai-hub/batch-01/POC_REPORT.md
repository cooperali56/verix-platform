# Batch 01 — POC Report（技术 PoC 验证报告）

> 日期：2026-12-09 · 真实运行验证，证据在 `poc/ai-hub/evidence/`

## 1. 环境与版本

| 项 | 值 |
|---|---|
| 后端 | Python 3.12.16 · FastAPI 0.165.0 · SQLAlchemy 2.0.58 |
| PoC 虚拟环境 | `poc/ai-hub/.venv`（独立，不污染根 .venv） |
| Agno | **3.3.2**（`agno[openai,os,mcp,postgres]`，Apache-2.0，Copyright 2025-2026 Agno Inc.） |
| OpenSandbox | SDK **1.3.0** + server **1.3.0**（Apache-2.0） |
| MCP | fastmcp 4.2.7 + mcp 2.3.0 |
| 测试库 | 隔离 PostgreSQL 18.7（`verix-poc-pg`，127.0.0.1:5433，独立数据卷）+ SQLite |
| 真实模型 | **无**（无 OPENAI_API_KEY 等凭据，无本地 Ollama） |

## 2. 验证矩阵（P01–P12 + BIZ-01）

| ID | 验证项 | 状态 | 证据 |
|---|---|---|---|
| P01 | 真实模型及 AgentOS | **BLOCKED** | 无模型凭据；Agno 3.3.2 结构已探明（`agno.os` 为独立服务），AgentOS 启动与真实模型调用未执行 |
| P02 | 动态资产 | **PASS** | `p02_summary.json`（13 断言）：草稿/发布/版本/重启查询/未发布草稿隔离 |
| P03 | Skill 复用 | **PASS** | `p03_summary.json`（13 断言）：SKILL.md 发现/加载/版本区分/路径安全 |
| P04 | 动态 Tool / 内部 MCP | **PASS** | `p04_summary.json`（9 断言）：函数/HTTP/MCP 工具 + 参数 Schema + 无效输入拒绝 |
| P05 | AI 创建 AI | **BLOCKED** | 需真实模型驱动 Builder Agent |
| P06 | Workflow | **PASS** | `p06_summary.json`（7 断言）：两节点/结构化结果/节点状态/异常可见 |
| P07 | 异步可靠执行 | **PASS** | `p07_summary.json`（11 断言）：状态机/幂等/恢复/取消/超时（真实 PostgreSQL + runtime 代码） |
| P08 | 版本锁定 | **PASS** | 含于 P02：`load(version=N)` 精确加载 + `current_version` 指针 + 草稿不污染已发布 |
| P09 | 权限与凭据 | **PASS** | `p09_summary.json`（7 断言）：RBAC/跨项目隔离/撤权/伪造身份拒绝（真实 RBAC + PostgreSQL） |
| P10 | OpenSandbox | **BLOCKED** | 部署 PASS（`opensandbox-server.log` healthy），沙箱隔离验证因 Docker 镜像拉取网络阻塞未完成（`p10_summary.json`） |
| P11 | Evaluation & Gate | **PASS** | `p11_summary.json`（6 断言）：Schema/规则评测正反例 + 负例阻断发布门禁 |
| P12 | Provider 替换 | **BLOCKED** | 需两个真实模型路径 |
| BIZ-01 | 业务服务可行性 | **BLOCKED** | 无测试用例管理/需求/API 测试执行业务模块 |

## 3. 各验证项细节

### P02 / P08 动态资产与版本锁定（PASS）

Agno 3.3.2 Components API 实测：
- `Agent.save(db, stage="draft"/"published")` 生成递增版本（1/2/3/4），组件 id 由 name 生成。
- `Agent.load(id, version=N)` 精确加载任意版本（指令 + 工具集合一致）。
- `published_only=True` 走 `current_version` 指针（=3），未发布草稿 v4 不落入正式路径；默认加载同样返回 published。
- `Registry` 还原函数工具可执行；无 Registry 时工具仅存 name/schema 引用、entrypoint 为 None（安全边界）。
- 重启（新进程打开同一 SQLite）后可查询已发布版本。

### P03 Skill 复用（PASS）

- `LocalSkills` 解析标准 SKILL.md（YAML frontmatter：name/description/metadata.version/license/allowed-tools + 正文 instructions）。
- references/scripts 文件被发现；两 Agent 引用同一 Skill；同名不同版本可区分；references 为 basename（无路径穿越向量）。
- 约束：目录名必须与 frontmatter `name` 匹配（Agent Skills 规范校验）。

### P04 动态 Tool / 内部 MCP（PASS）

- `@tool` 自动生成 Pydantic 参数 Schema；无效输入在客户端被校验拒绝。
- 配置驱动 HTTP Tool（httpx `trust_env=False`）真实调用受控本地服务，返回结构化结果。
- `MCPTools`（stdio，`StdioServerParameters`）连接 fastmcp 本地 server，发现 echo/add 工具，实际调用返回 `content='15' structured={'result':15}`。
- 注意：`MCPTools(command=list)` 在 3.3.2 有命名 bug，需用 `server_params`。

### P06 Workflow（PASS）

- `Workflow(steps=[step_parse, step_verify])` 两节点顺序执行，`previous_step_content` 传递输出，结构化最终结果，`step_results` 可观测每步 success/error，异常节点（抛异常）记录 error。

### P07 异步可靠执行（PASS，真实 PostgreSQL + VERIX runtime）

- TaskRun 状态机：queued → claim → running → 执行 → succeeded。
- 幂等：重复 `idempotency_key` 被数据库唯一约束拒绝。
- Worker 中断恢复：stale lease 的 running 任务被 `_recover` 重新排队（worker_lost → retry）。
- 取消：queued 任务可标记 cancelled；超时：`_record_error` 标记 timed_out + error_code。
- 限制：本验证直接驱动 `runtime.py` 真实函数（证明持久化状态机与恢复逻辑），未拉起真实 Celery worker 进程（需完整 RabbitMQ/Redis 栈）。

### P09 权限与凭据（PASS，真实 RBAC + PostgreSQL）

- 用 VERIX 真实 `Rbac`/`Projects`/`Identity`/`AccessTokens` 代码 + 隔离 PostgreSQL：
- 有权限 token 通过 `require`；未授权权限抛 `Forbidden`；伪造 token 抛 `Unauthenticated`。
- 项目 owner 隔离：A 仅见自己项目，跨项目 `get` 抛 `ProjectMissing`。
- 撤权即时生效：角色停用后原 token 权限失效。
- 凭据安全：access token 仅含 sub/sid 声明，无密钥原文。

### P10 OpenSandbox（BLOCKED：部署 PASS + 隔离未验证）

- server 部署成功（`127.0.0.1:8082/health` → healthy），Docker 后端加固配置（drop_capabilities/no_new_privileges/pids_limit/publish_host=127.0.0.1）。
- **限制**：默认 Docker 后端未启用 gVisor/Firecracker（"Secure runtime is not configured"）；且 `docker pull` 报 registry mirror TLS handshake timeout，无法拉取 execd/egress/沙箱镜像，沙箱隔离断言未执行。

### P11 Evaluation & Gate（PASS）

- Pydantic Schema 评测（正例通过、负例缺字段拒绝）+ 确定性规则评测（非法枚举拒绝）+ 负例阻断发布门禁。
- 限制：真实 Run 与模型/Tool Trace、Token/耗时关联需模型，未验证。

## 4. 反向测试覆盖

| 反向项 | 结果 |
|---|---|
| 无效 Schema | P04/P11：客户端 Pydantic 校验拒绝 |
| 未发布草稿 | P02：published_only 不返回草稿 |
| 跨项目访问 | P09：ProjectMissing |
| 原生路由旁路 | P09：伪造 token → Unauthenticated；Agno 组件默认走 current_version |
| 无授权 Tool | P04：函数工具无 Registry 时 entrypoint=None 不可执行 |
| 审批拒绝/失效 | P09：撤权即时生效（角色停用后 token 失效） |
| 凭据进入日志/模型请求 | P09：access token 无密钥原文 |
| Skill 路径穿越 | P03：references 为 basename，无 `../` 向量 |
| SSRF/外部网络禁止 | P10（BLOCKED，镜像网络未恢复，未执行） |
| 脚本超时 | P07：timed_out + error_code（真实 runtime） |
| 资源清理 | P07/P09：隔离测试库可清理；OpenSandbox server 已停 |
| 重复任务/未知写入 | P07：idempotency_key 唯一约束拒绝重复 |
| Provider 不支持恢复/取消 | P07：_recover 对 stale lease 明确重试（worker_lost），未知任务标记 unknown_task |

## 5. 复用矩阵（五个核心模块 + Business Integration）

| 逻辑职责 | 覆盖方式 | 证据 |
|---|---|---|
| Agent 执行 | **NATIVE**（agno.agent.Agent） | P02 |
| Workflow 编排 | **NATIVE**（agno.workflow.Workflow + Steps/Parallel/Condition） | P06 |
| Skill 加载 | **NATIVE**（agno.skills.LocalSkills，兼容 Agent Skills） | P03 |
| Tool / MCP | **NATIVE**（@tool + MCPTools）+ **ADAPTER**（HTTP Tool 薄封装） | P04 |
| 组件版本/发布 | **NATIVE**（save/load/version/draft/published + Registry） | P02/P08 |
| 模型适配 | **NATIVE**（agno.models，多 Provider extras），真实调用未验证 | P01 BLOCKED |
| 结构化输出 | **NATIVE**（output_schema/output_model），真实解析未验证 | — |
| 持久化 | **NATIVE**（agno.db: SQLite/Postgres）+ 复用 VERIX PostgreSQL | P02/P07 |
| Run/异步/调度 | **ADAPTER**（复用 VERIX Celery + TaskRun 状态机，不启用 Agno 任务队列） | P07 |
| 权限/授权 | **ADAPTER**（复用 VERIX RBAC/projects，不启用 AgentOS authz） | P09 |
| 评测 | **NATIVE**（agno.eval）+ **CUSTOM**（确定性规则评测薄层） | P11 |
| 观测/Trace | **UNVERIFIED**（agno.tracing 存在，需真实模型） | — |
| 沙箱 | **NATIVE**（agno.sandbox 抽象）+ OpenSandbox（**UNVERIFIED** 隔离） | P10 BLOCKED |
| Business Integration（Scene/Binding/Context/Output） | **CUSTOM**（VERIX 薄领域层，本批次未实施，属 Batch 04） | — |

## 6. 可复现命令

```bash
# 独立环境
.venv/bin/python -m venv poc/ai-hub/.venv
poc/ai-hub/.venv/bin/pip install "agno[openai,os,mcp,postgres]==3.3.2" "opensandbox==1.3.0" "opensandbox-server==1.3.0"

# 隔离测试库（P07/P09）
docker run -d --name verix-poc-pg -e POSTGRES_DB=verix_poc_test -e POSTGRES_USER=verix_poc \
  -e POSTGRES_PASSWORD=poc-test-only-pg -p 127.0.0.1:5433:5432 postgres:18.7-trixie
PYTHONPATH=apps/backend/src VERIX_DB_HOST=127.0.0.1 VERIX_DB_PORT=5433 POSTGRES_DB=verix_poc_test \
  POSTGRES_USER=verix_poc POSTGRES_PASSWORD=poc-test-only-pg .venv/bin/alembic -c apps/backend/alembic.ini upgrade head

# 各实验
cd poc/ai-hub
.venv/bin/python experiments/p02_dynamic_assets.py   # P02/P08
.venv/bin/python experiments/p03_skill_reuse.py       # P03
.venv/bin/python experiments/p04_dynamic_tools.py     # P04
.venv/bin/python experiments/p06_workflow.py          # P06
.venv/bin/python experiments/p11_eval.py              # P11
../../.venv/bin/python experiments/p09_permissions.py # P09
../../.venv/bin/python experiments/p07_async.py       # P07
```
