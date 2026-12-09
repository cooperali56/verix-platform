# Batch 05 — 评测、观测与质量门禁设计

> 状态：已实施 | 日期：2026-12-09

## 1. 架构

```
业务/前端
   │
   ▼
/api/v1/ai/eval/*   (evaluation_api.py, 15 端点)
   │
   ▼
evaluation.py
   ├─ DatasetService（数据集 / 版本 / 样本）
   ├─ EvaluatorService（锁定评测器版本与配置指纹）
   ├─ ExperimentService（预算夹紧、版本锁定）
   ├─ run_experiment（Worker 内联执行）
   ├─ compare_experiments（回归比较）
   └─ QualityGate（发布前校验 + 指纹失效）
   │
   ▼
evaluators.py（Schema / Rule / Reference / LLM Judge / Human）
   │
   ▼
既有：Provider（Agno）、ai_runs、ai_run_events、TaskRun、Celery、RBAC
```

**不新增**：执行引擎、调度器、事件平台、权限系统、向量库、独立观测服务。

## 2. Agno 评测能力复用边界

| Agno 能力 | 是否复用 | 说明 |
|---|---|---|
| `AgentAsJudgeEval` | ✅ **复用** | `run(input, output)` 直接评价既有输出，返回 score/passed/reason |
| `AccuracyEval` | ❌ 未用 | 需要重新跑 Agent（输入→执行），我们已有真实输出，重复执行会浪费预算 |
| `ReliabilityEval` | ❌ 未用 | 校验 tool 调用序列，本轮样本无 tool 断言需求 |
| `PerformanceEval` | ❌ 未用 | 测函数运行时/内存，与业务质量判定无关 |

Judge 复用方式：

```python
judge = AgentAsJudgeEval(criteria=..., scoring_strategy="numeric",
                         threshold=..., model=OpenAIChat(..., trust_env=False))
result = judge.run(input=<sample>, output=<wrapped output>)
score, passed, reason = result.results[0].score, .passed, .reason
```

已验证真实返回：`score=8, passed=True, reason="..."`。

## 3. 数据模型（新增 8 表）

| 表 | 编号 | 必要性 |
|---|---|---|
| `ai_eval_datasets` | DS | 数据集身份与项目归属 |
| `ai_eval_dataset_versions` | — | 版本化；正式版本不可静默修改 |
| `ai_eval_samples` | — | 样本（input/reference/expected/category/source） |
| `ai_evaluators` | EVL | 评测器类型、配置、version（配置指纹可追溯） |
| `ai_eval_experiments` | EXP | 实验锁定 capability_version + dataset_version + evaluator 快照 |
| `ai_eval_results` | — | 单样本结果（Run/评分/依据/耗时/用量/状态） |
| `ai_quality_policies` | QPL | 门禁策略（通过率、必要评测器、人工要求、version） |
| `ai_quality_checks` | — | 发布证据（绑定草稿指纹，变化即失效） |

未新增：向量表、Prometheus 表、独立事件表。

## 4. 评测器契约

| 类型 | 判定 | 安全约束 |
|---|---|---|
| `schema` | `validate_payload`（JSON Schema 子集） | 无代码执行 |
| `rule` | 白名单规则：required_fields / field_enum / field_range / min_items / max_items / regex | 规则类型白名单，**禁止 eval/exec/动态导入** |
| `reference` | coverage / exact / contains，基于扁平化字段覆盖 | 不做模糊文本相似度当事实 |
| `llm_judge` | Agno AgentAsJudgeEval，numeric 评分 + 阈值 | 样本与输出包裹为 `<sample>/<output>`，系统指令声明其为不可信数据 |
| `human` | `pending_human`（不判失败） | 最小人工评分接口 |

**失败分类**（互不混淆）：

| 状态 | 含义 |
|---|---|
| `passed` | 执行成功且全部评测器通过 |
| `quality_failed` | 执行成功，质量不达标 |
| `schema_failed` | 输出不符合 Capability 契约 |
| `ai_failed` | AI 执行失败（Provider/模型错误） |
| `evaluator_failed` | 评测器自身异常/结果缺失 |
| `cancelled` / `not_run` | 用户取消 / 未执行 |
| `pending_human` | 等待人工评价 |

## 5. 实验执行

- Worker 内**内联**调用 Provider（不嵌套 TaskRun，避免单 Worker 自等死锁）；
- 每个样本创建独立正式 `ai_runs`（真实输出、用量、错误可追溯）；
- 预算：样本 ≤200、重复 ≤5、并发 ≤4、评测器 ≤10，Worker 超时 1800s；
- 取消：样本边界检查 `cancel_requested`，终态置 `cancelled`；
- 部分失败：单样本失败不阻断实验，汇总统计 `failed`。

**汇总口径**：

```
pass_rate = passed / executed
not_run   = total_planned - executed   （不计入分母）
pass_rate_denominator = executed
```

## 6. 回归比较

前置条件（不满足即拒绝，避免"质量提升"误判）：

1. 同一 `dataset_version_id`；
2. 同一评测器签名（id + version + config_fingerprint 排序后哈希）；
3. 同一项目。

输出：`pass_rate_delta`、`regressed_samples`、`fixed_samples`、
`newly_failed_samples`、Token 变化，并声明"LLM Judge 非绝对事实"。

## 7. 质量发布门禁

```
publish(capability)
  → 基础门禁（Batch 02：配置/依赖/资源/契约/权限/安全）
  → QualityGate.verify_for_publish
       policy 未启用 → 跳过（向后兼容）
       policy 启用 → 计算 draft_fingerprint（capability + asset 最新版本 + 依赖 + 契约）
                    → 必须存在 passed && fingerprint 匹配 && policy_version 匹配 的证据
                    → 否则 422
```

判定规则：

| 情况 | 结果 |
|---|---|
| 无实验/实验不存在 | 拒绝 |
| 实验未 succeeded（评测器失败/取消） | 拒绝 |
| 未执行样本 | 拒绝 |
| 通过率 < min_pass_rate | 拒绝 |
| 缺少必要评测器 | 拒绝 |
| 要求人工评价但无记录 | 拒绝 |
| 草稿/依赖/策略变化 | 指纹不匹配 → 拒绝 |

**AI Builder 无法绕过**：Builder 工具面无评测写入门禁/策略接口，且草稿变化会自动使证据失效。

## 8. 观测

- 复用 `ai_runs` / `ai_run_events` / `ai_builder_runs`，统一五类执行来源；
- `GET /ai/eval/stats` 从 DB 聚合（不受分页/截断影响）：
  运行数、状态分布、成功率、失败率、错误分类、Token 合计、平均耗时、成本已知性；
- 未知 Token 记 `null`，成本 `cost_known=false`，不硬编码价格估算；
- 不记录模型隐藏推理过程。

## 9. 状态三元分离

| 维度 | 来源 |
|---|---|
| AI 执行状态 | `ai_runs.status` |
| 质量状态 | `ai_eval_results.status` |
| 业务采用状态 | `ai_business_candidates.status` |

三者互不覆盖：AI 成功 ≠ 质量通过；质量通过 ≠ 业务已采用。