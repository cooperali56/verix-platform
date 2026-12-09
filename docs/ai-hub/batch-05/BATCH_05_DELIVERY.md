# Batch 05 — 交付报告

> 日期：2026-12-09 · 仅执行 Batch 05 后端
> **Batch 05 验收：54 项断言 → 54 PASS / 0 FAIL**
> **Gate 05：PASS（AI Hub 授权范围内）**

---

## 1. 阶段准入调整记录

按用户授权：

| 门 | 状态 | 说明 |
|---|---|---|
| Gate 04-Core（集成基础设施与契约） | **PASS** | Batch 04 37/37 |
| Gate 04-Business（真实业务闭环） | **BLOCKED** | 需求/用例/接口测试模块不存在 |
| 原完整 Gate 04 | **BLOCKED（历史保留）** | 未修改历史报告，未以 Fixture 冒充业务采用 |

本批未将 Fixture 验证作为业务采用证据。

---

## 2. Task A—J 逐项结果

| Task | 范围 | 状态 | 证据 |
|---|---|---|---|
| A | Dataset（版本化、样本、导入、审核标记） | **PASS** | E2E-01 |
| B | Evaluator（Schema/Rule/Reference/LLM Judge/Human） | **PASS** | E2E-01 + 单测 10 项 |
| C | Experiment（真实批量执行、预算、取消） | **PASS** | E2E-01/05 |
| D | Result & Regression | **PASS** | E2E-02 |
| E | Quality Release Gate | **PASS** | E2E-03 |
| F | Observability | **PASS** | E2E-05 |
| G | Builder 优化闭环 | **PASS** | E2E-04 |
| H | API 与前端契约 | **PASS** | 15 端点 + API.md |
| I | 安全与可靠性审查 | **PASS** | E2E-05/06 + Batch 01—04 复审 |
| J | 真实评测验收 | **PASS** | 54 项断言 |

---

## 3. Agno 评测能力实际复用

| Agno 能力 | 结论 |
|---|---|
| `AgentAsJudgeEval` | **复用**（`run(input, output)` 评价既有输出） |
| `AccuracyEval` | 未用（需重跑 Agent，浪费预算且有重复执行风险） |
| `ReliabilityEval` | 未用（本轮无 tool 调用序列断言需求） |
| `PerformanceEval` | 未用（测函数运行时/内存，非业务质量） |

真实调用验证：`score=8, passed=True, reason=...`，并已纳入 E2E-01 的 `judge-v1` 评测器。

**未引入** Langfuse / Phoenix / LangChain / LangGraph / 独立评测服务（无必要）。

---

## 4. 新增数据模型及必要性（8 表）

| 表 | 必要性 |
|---|---|
| `ai_eval_datasets` | 数据集身份与项目隔离 |
| `ai_eval_dataset_versions` | 版本化；正式版本不可静默修改（实测 422） |
| `ai_eval_samples` | 样本输入/参考/标签/来源 |
| `ai_evaluators` | 评测器类型、配置、version（可追溯） |
| `ai_eval_experiments` | 版本锁定 + 评测器快照 + 进度 |
| `ai_eval_results` | 单样本真实 Run、评分、依据、用量 |
| `ai_quality_policies` | 门禁阈值与版本（审计） |
| `ai_quality_checks` | 发布证据 + 草稿指纹（失效机制） |

未新增：向量表、指标表、事件表、第二运行表。

---

## 5. 真实评测证据（E2E-01，27 项）

| 证据 | 实际结果 |
|---|---|
| 数据集（DS-000001）4 类样本 | 正向/异常/边界/不完整需求 |
| 正式版本锁定 | 修改返回 422 |
| 四类评测器 | schema / rule / reference / llm_judge |
| 真实批量评测 | `status=succeeded`，`executed=4`，`pass_rate=1.0` |
| 单样本结果 | 4 条，均含真实 `run_id` |
| 分项评分 | schema/rule/reference/judge 全部落库 |
| Run 可追溯 | `/ai/runs/{id}` `succeeded`，`usage.input_tokens=209` |
| 汇总口径 | `pass_rate_denominator`、`not_run` 独立统计 |

---

## 6. 版本回归证据（E2E-02）

- 同一数据集版本 + 同一评测器签名（id+version+config_fingerprint）才允许比较；
- 实测 `pass_rate_delta=0.0`、`regressed_samples=[]`、Token 对比可用；
- 跨数据集/跨评测器比较被拒绝（422，单测覆盖）；
- 结论明确标注「LLM Judge 非绝对事实」。

---

## 7. 质量门禁证据（E2E-03）

| 断言 | 结果 |
|---|---|
| 策略创建（QPL-000001，version 递增） | PASS |
| 无有效证据发布 | **422 拒绝** |
| 质量不达标（pass_rate 0% < 100%） | 检查 `passed=false` |
| 评测器/实验失败 | `reason=experiment_not_succeeded`，不判通过 |
| 未授权降低门禁 | **403** |
| 达标证据（按真实达成率） | 检查通过 → 发布 **200** |
| 草稿变更后旧证据 | **422 失效** |

发布兼容性：未配置策略的 Capability 行为与 Batch 02 完全一致（Batch 02 回归 82/82 已验证）。

---

## 8. Builder 优化闭环证据（E2E-04）

| 步骤 | 实际结果 |
|---|---|
| 真实评测产生失败 | `quality_failed`，原因「缺少必填字段: test_data」 |
| 证据带入工作空间 | 201，`metadata.evidence` 含 experiment/sample/run |
| Builder 真实优化 run | `succeeded` |
| 创建优化后草稿 | `('agent','b5o-fixed-...')` |
| 未修改评测器 | evaluator version 仍为 1 |
| 未覆盖正式版本 | 原 Capability 仍 `published` |
| 未自动发布 | 仅生成 `ready` 计划 |
| 回归评测 | 优化版本 `pass_rate=1.0`（如实记录） |

---

## 9. 运行观测与统计

- 统一覆盖普通 Run、Builder Run、Debug Run、Business Run、Evaluation Run；
- `GET /ai/eval/stats` 从 DB 全量聚合：总数、状态分布、成功率/失败率、错误分类、
  Token 合计、平均耗时、成本已知性；
- Token 未知记 `null`；成本 `cost_known=false`，**不硬编码价格**；
- 不记录模型隐藏推理过程。

---

## 10. 安全审查结果（Batch 01—05）

| 项 | 状态 |
|---|---|
| 用户/项目权限隔离（跨项目 403） | PASS |
| 执行期间撤权（Run/绑定/评测均即时 403） | PASS |
| 正式版本不可变（asset/capability/dataset） | PASS |
| 传递依赖锁定与快照 | PASS |
| Provider 替换（agno/direct） | PASS |
| 凭据保护（无 sk- 泄漏，仅 env 引用） | PASS |
| SSRF（私网/回环/元数据地址 422） | PASS |
| MCP 受控注册（任意 command 拒绝） | PASS |
| 不可信脚本执行拒绝（422） | PASS |
| Builder 工具面（无 publish） | PASS |
| 自动发布限制（计划不发布） | PASS |
| Run Cancel + SSE 重连 | PASS |
| Worker 恢复与任务幂等 | PASS |
| Builder 内联 Debug Run（预算/取消边界） | PASS（见 §11 修复） |
| Experiment 预算（样本/重复/并发/超时） | PASS |
| LLM Judge Prompt Injection | PASS（样本与输出包裹为不可信数据 + 指令声明） |
| 质量门禁绕过 | PASS（策略权限 + 指纹失效） |
| 敏感评测数据泄露 | PASS（跨项目 403 + 无凭据） |
| 非幂等副作用 | PASS（业务工具 R2/R3 默认拒绝；评测禁用副作用工具） |

### Batch 04 额外确认

| 项 | 状态 |
|---|---|
| Fixture 未注册到正式环境 | PASS（`/adapters` 标注 `test_fixture=true`，生产场景不出现） |
| `ai_fixture` 不进入生产模型 | PASS（独立 schema，不进迁移） |
| 并发采用不重复创建 | PASS（幂等，count=1） |
| 部分失败可恢复 | PASS（候选状态 partial/blocked，不误写 Run） |
| 缺少领域服务返回明确未就绪 | PASS（409 `业务模块未就绪`） |

---

## 11. 本批修复的真实缺陷

1. **迁移权限写入静默失败**：`op.bulk_insert` 未落库导致外键失败 → 改为显式 `INSERT ... ON CONFLICT`。
2. **`evaluation_router` 导入被 ruff 作为未用删除** → 重新引入并验证模块注册。
3. **`bind_scene` 返回体位于 `except` 之后不可达**（Batch 04）→ 已修正。
4. **质量门禁证据指纹仅含正式版本** → 修正为包含最新草稿版本，草稿变更即失效（E2E-03 验证）。

**Builder 内联 Debug Run 边界**：已确认取消在样本/Run 边界生效，墙钟与写入预算约束生效；
Batch 03 的 12 项安全断言在 Batch 05 回归中继续通过。

---

## 12. 新增依赖

**无新增第三方依赖**（复用 Agno 3.3.2、SQLAlchemy、Celery 等）。

---

## 13. 新增与修改文件及代码量

| 文件 | 行数 |
|---|---|
| `ai_hub/evaluators.py` | 386 |
| `ai_hub/evaluation.py` | 902 |
| `ai_hub/evaluation_api.py` | 268 |
| `migrations/versions/0017_ai_evaluation.py` | 278 |
| `tests/test_ai_evaluation.py` | 167 |
| `ai_hub/models.py`（+8 表） | +210 |
| `main.py`（评测接线） | +520 |
| `identity/permissions.py`（+5 权限） | +40 |
| `workers/ai_tasks.py`（`ai.eval`） | +25 |
| `ai_hub/api.py`（质量门禁接入） | +8 |

约 2 800 行（含测试与迁移）。

---

## 14. 实际测试命令及结果

```bash
cd apps/backend
ruff check .                # All checks passed
ruff format --check .       # 132 files already formatted
python -m pytest -q         # 91 passed（+10 评测单测）
uv run pyright              # 0 errors
uv run lint-imports         # 13 contracts kept
alembic upgrade head        # 空库 verix_b5 PASS
alembic check               # 空库 + 现有库：无漂移
pip-audit                   # No known vulnerabilities
```

真实模型 E2E（隔离 PG:5433 / Redis:6380 / RabbitMQ:5673 + 真实 Worker/Beat）：

| 验收集 | 断言 | 结果 |
|---|---|---|
| E2E-01 数据集与真实评测 / E2E-02 回归 / E2E-03 门禁 | 27 | PASS |
| E2E-04 Builder 优化闭环 | 9 | PASS |
| E2E-05/06 可靠性与安全 | 18 | PASS |
| **Batch 05 合计** | **54** | **54 PASS** |

---

## 15. 前端接入契约

见 `API.md` §10 与 `docs/ai-hub/batch-04/API.md`。要点：

1. 已发布数据集版本只读，修改需新建版本；
2. 评测器规则表单化，禁止任意表达式；
3. 结果按 8 种状态区分展示；
4. Token 未知显示「未知」，成本显示「未确认」；
5. 禁止把 AI Run 成功渲染为质量通过或业务已采用。

---

## 16. 真实业务模块接入清单

见 `BUSINESS_INTEGRATION_GUIDE.md`。最小解阻塞：实现 testcase 领域服务 + `BusinessOutputSaver`，
配置 BIZ-01 绑定后即可跑真实业务闭环，并将其纳入本批已就绪的质量门禁与评测体系。

---

## 17. 剩余限制、延期与阻塞

| 项 | 状态 | 说明 |
|---|---|---|
| 真实业务集成（BIZ-01/02） | **BLOCKED** | 业务模块不存在 |
| AI Hub 前端 | **DEFERRED** | 未开发 |
| 完整 RAG / 向量库 | **DEFERRED** | 未实现 |
| OpenSandbox / 不可信代码执行 | **DEFERRED** | 明确禁止 |
| 第三方 AI 生态 / External Runtime | **DEFERRED** | 未实现 |
| 对外 MCP Server | **DEFERRED** | 未实现 |
| 独立观测微服务 | **DEFERRED** | 用既有表聚合替代 |
| 模型训练/微调 | **DEFERRED** | 未实现 |
| 无人监督自动发布 | **DEFERRED** | 明确禁止 |
| 人工评价 UI | **DEFERRED** | 仅后端 `pending_human` 状态 |
| 成本估算 | **NOT IMPLEMENTED** | 无可靠价格源，返回 unknown |

---

## 18. Git 工作区状态

- 分支 `dev`，HEAD `b1e9dff`，**Batch 03/04/05 均未提交**
- 修改：`main.py`、`models.py`、`runtime.py`、`providers.py`、`application.py`、`api.py`、
  `builder_api.py`、`permissions.py`、`workers/ai_tasks.py`、`migrations/env.py`、
  `tests/test_api.py`、`tests/test_ai_hub.py`、`docs/ai-hub/batch-02/BATCH_02R_DELIVERY.md`
- 新增：12 个 `ai_hub` 源文件、3 个迁移、3 个测试文件、`docs/ai-hub/batch-03|04|05/`
- 未跟踪：`poc/`（实验与证据）
- **未提交、未推送、未部署**

---

## 19. Gate 05 结论

**Gate 05：PASS（AI Hub 授权范围内）**

| Gate 条件 | 结果 |
|---|---|
| 版本化 Dataset 可用 | PASS |
| 确定性评测 + 真实模型评测可用 | PASS |
| Experiment 实际执行可用 | PASS |
| 版本回归与失败样本定位可用 | PASS |
| 质量发布门禁真实有效 | PASS |
| Builder 可基于真实证据修改草稿 | PASS |
| 运行观测与安全治理有效 | PASS |
| Batch 02—04 无回归 | PASS（82 / 43 / 37） |
| 无影响核心能力的未解决缺陷 | PASS |

---

## 20. 最终验收分项

| 领域 | 状态 | 说明 |
|---|---|---|
| AI Hub Core Backend | **PASS** | Batch 02 82/82 |
| AI Builder | **PASS** | Batch 03 43/43 |
| Business Integration Infrastructure | **PASS** | Batch 04-Core 37/37 |
| Quality & Observability | **PASS** | Batch 05 54/54 |
| Real Business Integration | **BLOCKED** | 业务模块缺失 |
| Frontend Integration | **DEFERRED** | 未开发 |
| External AI Ecosystem | **DEFERRED** | 未接入 |
| Sandbox Execution | **DEFERRED** | 明确禁止 |

**当前后端基线：在已授权范围内验收完成；真实业务集成与前端仍待后续批次。**

---

## 21. Batch 05 最小建议（供后续决策）

1. 实现最小 testcase 领域服务（草稿创建/查询 + 校验）与 `BusinessOutputSaver`，打开 BIZ-01。
2. 为已发布的 Capability 逐步启用质量策略（先 shadow 观察，再强制）。
3. 用 `ai_business_feedback` + 评测结果构建最小数据集回流（人工审核后入库）。
4. 前端接入 Batch 02-F 时优先做「评测结果 + 门禁状态 + 候选采用」三块。