# Batch 01-R — 补充技术验证与最终选型报告（终版）

> 日期：2026-12-09 · 集中补验 + 模型/沙箱实测，未开始 Batch 02，未提交/推送/部署

## 1. R01—R08 逐项结果

| 补验项 | 状态 | 断言 | 结论 |
|---|---|---|---|
| R01 真实模型验证 | **PASS** | 7/7 | DeepSeek 真实调用/Agent/Tool Calling/结构化输出/异常/流式 |
| R02 AI 创建 AI | **PASS** | 4/4 | Builder 实际持久化 Agent 草稿，未发布、无发布工具 |
| R03 OpenSandbox 安全 | **PARTIAL** | 11（9 隔离 PASS + 2 边界） | 容器级隔离通过；网络拒绝/CPU内存未验、userns 强隔离不可用 |
| R04 完整异步链路 | **PASS** | 7/7 | 真实 Worker+Beat+RabbitMQ+Redis 全链路 |
| R05 版本锁定及权限 | **PASS** | 9/9 | PostgreSQL 持久化 + 权限集成 + Skill 不序列化边界 |
| R06 评测及观测 | **PASS** | 7/7 | Token/耗时/门禁/异常/脱敏 |
| R07 Provider 替换 | **PASS** | 5/5 | Agno 与 Direct LLM 同契约切换 |
| R08 依赖安全 | **PASS** | — | pip-audit 无已知漏洞；`agno[os]` 剔除 |

## 2. P01—P12 最新验收状态

| ID | 状态 | 断言 | 说明 |
|---|---|---|---|
| P01 | **PASS** | 7 | R01 真实模型 |
| P02 | **PASS** | 13 | 不变 |
| P03 | **PASS** | 13 | 不变 |
| P04 | **PASS** | 9 | 不变 |
| P05 | **PASS** | 4 | R02 AI 创建 AI |
| P06 | **PASS** | 7 | 不变 |
| P07 | **PASS** | 11+7 | R04 完整链路升级 |
| P08 | **PASS** | 含 P02/R05 | 不变 |
| P09 | **PASS** | 7+2 | R05 权限集成 |
| P10 | **PARTIAL** | 9 PASS + 2 边界 + 2 NOT RUN | 容器级隔离 PASS；网络拒绝/CPU内存未验、userns 不可用 |
| P11 | **PASS** | 6+7 | R06 补 Token/耗时/门禁 |
| P12 | **PASS** | 5 | R07 Provider 替换 |
| BIZ-01 | **延期** | — | 业务模块缺失，延期至 Batch 04 |

## 3. BIZ-01 单独延期说明

仓库无测试用例管理/需求/API 测试执行业务模块，BIZ-01 单独延期至 Batch 04。本批次未开发业务模块、未宣称真实业务集成通过。

## 4. 真实运行命令及证据路径

```bash
# 模型验证（凭据经 poc/ai-hub/.env.llm 注入，已 gitignore，不进日志/报告）
cd poc/ai-hub
.venv/bin/python experiments/r01_real_model.py           # R01 → PASS 7/7
.venv/bin/python experiments/r02_ai_builds_ai.py         # R02 → PASS 4/4
.venv/bin/python experiments/r06_eval_observability.py   # R06 → PASS 7/7
.venv/bin/python experiments/r07_provider_replacement.py # R07 → PASS 5/5
# 沙箱隔离（需先配置 Docker daemon 代理 + 启动 server）
env -u ALL_PROXY -u HTTP_PROXY -u HTTPS_PROXY -u NO_PROXY -u no_proxy \
  .venv/bin/python experiments/r03_sandbox_isolation.py  # R03 → 9 PASS + 边界
# 异步链路（R04，隔离 RabbitMQ:5673 + Redis:6380 + Worker/Beat）
../../.venv/bin/python experiments/r04_async_full.py
```

**证据**：`poc/ai-hub/evidence/{r01..r08}_summary.json`、`r04-worker.log`、`r04-beat.log`、`opensandbox-server.log`

## 5. PASS / FAIL / BLOCKED / NOT RUN 统计

| 状态 | 数量 | 明细 |
|---|---|---|
| **PASS** | 11 项 / 116 断言 | P01-P09、P11、P12（除 P10）全部断言 PASS |
| **FAIL** | 0 | — |
| **PARTIAL** | 1 项 | P10（容器级隔离 9 项 PASS；网络拒绝 + CPU/内存 2 项 NOT RUN；userns 强隔离不可用） |
| **BLOCKED** | 0 | — |
| **延期** | 1 项 | BIZ-01 |

## 6. 机制验证与完整集成验证的区别

| 层级 | 项 | 说明 |
|---|---|---|
| 机制验证 | P02/P03/P04/P06/P08 | Agno 组件/Skill/Tool/Workflow 的 API 级验证 |
| 完整集成验证 | R01/R02/R06/R07（真实模型）、R04（真实 Worker）、R05/P09（真实 PostgreSQL+RBAC）、R03（真实沙箱） | 真实模型调用、真实队列分发、真实授权、真实隔离 |

## 7. Agno SDK 最终采用建议

- **建议：ADOPT（SDK 进程内嵌入）**。真实模型（R01）、AI 创建 AI（R02）、评测观测（R06）、Provider 替换（R07）、组件版本/发布/Registry（P02/P08/R05）、Skill/Tool/MCP（P03/P04）、异步链路（R04）均已真实通过。
- 约束：`agno[os]` 剔除（避免重复 FastAPI/uvicorn/PyJWT）；Skill 版本须 VERIX 在 Capability 快照单独固定（Agent 快照不序列化 skills）。

## 8. OpenSandbox 最终采用建议及安全隔离等级

- **建议：CONDITIONAL（取决于隔离等级决策）**。
- **已通过（容器级隔离，9 项）**：独立文件工作空间、跨任务文件隔离、宿主敏感路径隔离、Docker Socket 不可访问、非特权 uid=1000、命令超时、凭据不泄露、产物清理。
- **未完全验证 / 不可用**：
  1. 网络默认**开放**（容器级），未配置 egress 策略验证"默认拒绝/允许列表"；
  2. CPU/内存/进程数限制未显式验证；
  3. `isolation`（userns 文件系统隔离）当前宿主机**不可用**（内核禁止非特权 userns，`available=False`，isolator=bwrap）。
- **隔离等级**：当前为容器级隔离（默认 Docker + drop_capabilities/no_new_privileges/pids_limit）；强隔离需 Firecracker microVM（OpenSandbox Fast Sandbox），当前环境未启用。

## 9. 许可证及依赖安全结论

- pip-audit（OSV）扫描 agno 3.3.2 + 126 传递依赖 → **无已知漏洞**。
- 许可证：agno/opensandbox/opensandbox-server/fastmcp/openai = Apache-2.0；mcp = MIT。
- `agno[os]` 生产剔除；正式仅需 `agno[openai]+[mcp]+[postgres]`。

## 10. 新增文件、代码、依赖及部署资源

- 新增实验脚本 7 个（r01/r02/r03/r04/r06/r07 + llmutil 辅助，约 500 行）+ r05 系列（前轮）。
- 新增证据 8 个 summary JSON + 日志。
- 依赖无新增（复用 agno/openai/opensandbox）。
- 宿主变更：`~/.docker/daemon.json` 添加 `proxies`（解决镜像拉取，已备份原文件）；Docker Desktop 已重启，verix-dev 已恢复 healthy。
- 生产代码改动：**零**。

## 11. 最新 Git 工作区状态

- 分支 `dev`，HEAD `0e89b4f`（未变）。
- 工作区未跟踪：`docs/ai-hub/` + `poc/`；`poc/ai-hub/.env.llm` 已 gitignore（含凭据，不提交）。
- 未提交/推送/部署。
- 临时资源：OpenSandbox server 已停；隔离容器 `verix-poc-pg/mq/redis` 保留（清理 `docker rm -f verix-poc-mq verix-poc-redis verix-poc-pg`）。

## 12. Batch 02 最小实现建议（未执行）

1. 核心资产/能力模型（复用 Agno 组件版本机制 + VERIX Capability 快照单独固定 Skill/Prompt 版本）。
2. Resource（模型配置/连接/凭据引用/Execution Profile）。
3. Runtime 统一执行契约（Direct LLM/Single Agent，薄 Adapter，不暴露 Agno 类型；复用 VERIX Celery/TaskRun）。
4. 沙箱：按隔离等级决策接入 OpenSandbox，补齐网络拒绝（egress）+ 资源限制 + 明确 microVM 与否。
5. 前置：确认 P10 隔离等级 + BIZ-01 延期，技术准入通过后进入。

## 13. 原始 Gate 01 结论及技术准入结论

| 结论 | 判定 | 说明 |
|---|---|---|
| **原始 Gate 01**（含 BIZ-01） | **NOT PASSED** | BIZ-01 业务模块缺失 |
| **技术准入结论**（BIZ-01 延期后） | **CONDITIONAL** | P01-P09/P11/P12 全 PASS；**P10 未完全 PASS**（网络拒绝 + CPU/内存限制 NOT RUN + userns 强隔离不可用） |

**最终判定**：
- **Agno SDK 嵌入：ADOPT**（全部真实验证通过）。
- **整体技术准入：CONDITIONAL**，唯一剩余阻塞是 **P10 沙箱隔离等级**——容器级隔离已过，但网络默认拒绝、CPU/内存限制、userns/microVM 强隔离未闭合。
- **解除 CONDITIONAL → ADOPT 的路径**：① 用户决策隔离等级（接受容器级隔离则补验网络拒绝 + 资源限制后 P10 可 PASS；要求强隔离则需 microVM 环境）；② 确认 BIZ-01 延期。

已停止，等待审查与 Batch 02 单独授权。
