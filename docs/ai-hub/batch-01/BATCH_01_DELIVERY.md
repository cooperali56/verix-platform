# Batch 01 — Delivery Report（统一交付汇总）

- **Overall**: BLOCKED（机制验证充分，但真实模型、沙箱隔离、Provider 替换三项安全关键验证未完成）
- **Gate 01**: NOT PASSED
- **ADR recommendation**: CONDITIONAL（非 ADOPT）
- **Scope**: Repository Audit + isolated PoC only

## Repository & environment

- **Branch / initial HEAD / final HEAD**: `dev` / `0e89b4f69c17cff94f7c0bbf1ae030a8916e0c64` / 同上（未提交）
- **Actual backend stack**: Python 3.12.16 · FastAPI 0.165.0 · SQLAlchemy 2.0.58 async · Celery 5.7 + RabbitMQ · Redis · PostgreSQL 18.7 · httpx · structlog · PyJWT/Argon2id
- **Existing facilities**: identity（JWT/RBAC）、projects（owner 隔离）、tasks（TaskRun 状态机）、audit
- **Framework/sandbox versions**: Agno **3.3.2**（Apache-2.0）· OpenSandbox SDK/server **1.3.0**（Apache-2.0）· fastmcp 4.2.7

## Test results

| ID | Assertion | Status | Evidence | Limitation |
|---|---|---|---|---|
| P01 | 真实模型及 AgentOS | BLOCKED | — | 无模型凭据（无 OPENAI_API_KEY/本地模型）；Agno 3.3.2 结构已探明 |
| P02 | 动态资产（草稿/发布/版本/重启查询） | PASS | `poc/ai-hub/evidence/p02_summary.json`（13） | 工具序列化依赖 model 非空；实现经 Registry 还原 |
| P03 | Skill 复用（发现/加载/版本/路径安全） | PASS | `p03_summary.json`（13） | 目录名须匹配 frontmatter name |
| P04 | 动态 Tool / 内部 MCP | PASS | `p04_summary.json`（9） | MCPTools(command=list) 有命名 bug，用 server_params 规避 |
| P05 | AI 创建 AI | BLOCKED | — | 需真实模型 |
| P06 | Workflow（两节点/结构化/异常可见） | PASS | `p06_summary.json`（7） | Agent 节点需模型 |
| P07 | 异步可靠执行（状态机/幂等/恢复/取消/超时） | PASS | `p07_summary.json`（11） | 直驱 runtime.py，未拉起 Celery worker 进程 |
| P08 | 版本锁定 | PASS | 含于 p02_summary.json | 实际 Run 绑定版本需模型 |
| P09 | 权限与凭据（RBAC/隔离/撤权/伪造身份） | PASS | `p09_summary.json`（7） | R2 审批策略（工具审批）属 Batch 02 实施 |
| P10 | OpenSandbox 隔离 | BLOCKED | `p10_summary.json` + `opensandbox-server.log` | 部署 PASS；镜像拉取 TLS timeout，隔离断言未执行 |
| P11 | Evaluation & Gate | PASS | `p11_summary.json`（6） | 真实 Run/Trace/Token 关联需模型 |
| P12 | Provider 替换 | BLOCKED | — | 需两个真实模型路径 |
| BIZ-01 | 业务服务可行性 | BLOCKED | — | 无测试用例/需求/API 测试执行业务模块 |

## Reuse & implementation impact

- **Native/config/adapter/custom/unsupported/unverified**：见 `POC_REPORT.md` 第 5 节复用矩阵。
- **Files / LOC / dependencies / services**：
  - 新增手写 PoC 代码：`poc/ai-hub/experiments/*.py`（9 个实验脚本 + 1 辅助，约 800 行）+ `fixtures/`（SKILL.md×2 + MCP server）。
  - 新增依赖：agno 3.3.2（+openai/os/mcp/postgres extras）、opensandbox 1.3.0、opensandbox-server 1.3.0、fastmcp/mcp（均仅装于隔离 venv，未改根 `pyproject.toml`/`uv.lock`）。
  - 临时服务：隔离 PostgreSQL 容器 `verix-poc-pg`、OpenSandbox server（已停）。
  - **未修改任何生产/业务代码、依赖清单或数据库 schema**。
- **Deployment & migration recommendation**：Agno SDK 进程内嵌入（不建独立 AgentOS 服务）；复用 VERIX 现有 PostgreSQL/Celery；无新迁移（组件持久化先用 Agno 自带表，正式落库需在 Batch 02 决策表归属）。
- **Provider replacement evidence & limitations**：组件版本机制（`load(version=N)` + `current_version`）证明执行器/版本可绑定与切换的调用边界；但真实 Agno 运行与第二实现（Direct LLM）切换未验证（缺模型）。

## Security, reliability & license

- **Actual tests and outcomes**：权限/撤权/伪造身份（P09）、幂等/恢复/取消/超时（P07）、Skill 路径安全（P03）、无效输入拒绝（P04）、负例阻断发布（P11）均真实通过。
- **License**：Agno Apache-2.0（Copyright 2025-2026 Agno Inc.，已核 PyPI license 全文）；OpenSandbox Apache-2.0；无企业/多租户附加条款触发点（未使用 AgentOS 控制面/企业目录）。
- **Blocking risks & missing evidence**：
  1. 真实模型凭据缺失 → P01/P05/P12 未验证。
  2. Docker 镜像拉取网络阻塞 → P10 沙箱隔离未验证，且 OpenSandbox 默认 Docker 后端未启用 gVisor/Firecracker。
  3. 业务模块缺失 → BIZ-01 未验证。
  4. 未跑 pip-audit/漏洞扫描（PoC venv 独立，未纳入项目 CI）。

## Deliverables

- `docs/ai-hub/batch-01/REPOSITORY_AUDIT.md`
- `docs/ai-hub/batch-01/POC_REPORT.md`
- `docs/ai-hub/batch-01/ADR_AI_HUB_RUNTIME.md`
- `docs/ai-hub/batch-01/BATCH_01_DELIVERY.md`（本文件）
- `poc/ai-hub/experiments/`（可复现实验脚本）+ `poc/ai-hub/evidence/`（脱敏证据 JSON/日志）+ `poc/ai-hub/fixtures/`

## Git / cleanup

- **Initial vs final working tree**：新增未跟踪 `docs/ai-hub/`（输入文档）+ `docs/ai-hub/batch-01/`（交付）+ `poc/ai-hub/`（PoC，含 `.gitignore` 排除 .venv/.pip-cache）；生产代码零改动。
- **Commit/push/deploy**: 否（未授权）。
- **Temporary resources cleanup**：OpenSandbox server 已停；隔离 PostgreSQL 容器 `verix-poc-pg` 保留（P07/P09 可复现），可 `docker rm -f verix-poc-pg` 清理；PoC venv/pip-cache 由 `poc/ai-hub/.gitignore` 排除。

## Decision for user

- **Gate result and why**: Gate 01 NOT PASSED——真实模型调用（P01/P05/P12）、沙箱隔离（P10）、真实业务接入（BIZ-01）三项未完成，属于 V1 安全关键/真实能力门禁，不能以机制验证替代。
- **Minimal next action / blockers**（按优先级）：
  1. 提供授权模型凭据（OpenAI 兼容 API key，或本地 Ollama/兼容端点），补跑 P01/P05/P12。
  2. 恢复 Docker 镜像拉取网络（配置 Docker daemon 代理或可达 mirror），补跑 P10 隔离断言并明确隔离后端。
  3. 确认测试领域业务模块现状（决定 Batch 04 走真实集成还是契约级验证）。
- **Batch 02 scope recommendation only**（未执行）：核心资产与能力（Asset/Capability/Resource 定义、版本、发布）、Runtime 基础（Direct LLM/Single Agent 执行、统一执行契约）、沙箱接入与安全策略；权限/异步复用 VERIX 现有设施；待 P01/P05/P10/P12 补验通过后再进入。
