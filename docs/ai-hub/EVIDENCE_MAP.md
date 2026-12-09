# 证据与断言映射（Batch 01—05 + 收尾）

> 目的：让每条验收断言可追溯到具体脚本与结果文件。
> 证据目录：`poc/ai-hub/evidence/`（未跟踪，属实验产物）。

---

## 1. 总账

| 批次 | 断言 | 结果 | 证据文件 |
|---|---|---|---|
| Batch 02 主验收 | 23 | PASS | `gate02_summary.json` |
| Batch 02 补充 | 6 | PASS | `gate02_supplement_summary.json` |
| Batch 02 取消/SSE | 15 | PASS | `gate02r_cancel_stream_summary.json` |
| Batch 02 完整性 | 12 | PASS | `gate02r_r04_summary.json` |
| Batch 02 模型专项 | 10 | PASS | `gate02_final_model_summary.json` |
| Batch 02 安全专项 | 16 | PASS | `gate02_final_security_summary.json` |
| **Batch 02 小计** | **82** | **PASS** | — |
| Batch 03 E2E-01 | 14 | PASS | `b03_e2e01_summary.json` |
| Batch 03 E2E-02/03/04/06 | 17 | PASS | `b03_e2e0234_summary.json` |
| Batch 03 E2E-05 | 12 | PASS | `b03_e2e05_summary.json` |
| **Batch 03 小计** | **43** | **PASS** | — |
| Batch 04 集成契约 | 21 | PASS | `b04_e2e_summary.json` |
| Batch 04 安全/业务阻塞 | 16 | PASS | `b04_e2e_security_summary.json` |
| **Batch 04 小计** | **37** | **PASS** | — |
| Batch 05 评测/回归/门禁 | 27 | PASS | `b05_e2e_eval_summary.json` |
| Batch 05 Builder 优化 | 9 | PASS | `b05_e2e_builder_summary.json` |
| Batch 05 可靠性与安全 | 18 | PASS | `b05_e2e_reliability_summary.json` |
| **Batch 05 小计** | **54** | **PASS** | — |
| 收尾专项（人工评价/覆盖度/指纹/Run 一致性/Fixture） | 15 | PASS | `closeout_summary.json` |
| **合计** | **231** | **231 PASS** | — |

---

## 2. 脚本 ↔ 断言对照

| 脚本 | 覆盖内容 | 断言数 |
|---|---|---|
| `experiments/gate02_e2e.py` | 资产/能力/资源/Run/结构化输出/SSE 基础 | 23 |
| `experiments/gate02_supplement.py` | Provider 替换、依赖锁定、导出等补充 | 6 |
| `experiments/gate02r_cancel_stream.py` | Cancel 语义、SSE 断线恢复、终态 | 15 |
| `experiments/gate02r_r04_completeness.py` | 契约完整性/边界 | 12 |
| `experiments/gate02_final_model.py` | 真实模型输出/用量/错误分类 | 10 |
| `experiments/gate02_final_security.py` | SSRF/MCP/脚本/权限/凭据 | 16 |
| `experiments/b03_e2e01.py` | AI 创建 AI 全链路（14） | 14 |
| `experiments/b03_e2e02_03_04.py` | 多轮/六类资产/调试/状态恢复 | 17 |
| `experiments/b03_e2e05_security.py` | Builder 权限/取消/冲突/发布边界 | 12 |
| `experiments/b04_e2e.py` | Scene/Binding/执行/替换/采用/幂等/溯源 | 21 |
| `experiments/b04_e2e_security.py` | 集成层安全 + BIZ 阻塞 | 16 |
| `experiments/b05_e2e_eval.py` | Dataset/Evaluator/Experiment/回归/门禁 | 27 |
| `experiments/b05_e2e_builder.py` | 失败证据 → Builder 优化 → 回归 | 9 |
| `experiments/b05_e2e_reliability.py` | 预算/取消/部分失败/跨项目/安全 | 18 |
| `experiments/closeout_e2e.py` | 人工评价/覆盖度/指纹/Run 一致性/Fixture | 15 |

---

## 3. 断言口径变更记录

| 批次 | 变更 | 原因 |
|---|---|---|
| Batch 02-R | 「86 条」→「56 条」 | 加法笔误（23+6+15+12=56），已在 `batch-02/BATCH_02R_DELIVERY.md` 勘误 |
| Batch 02 最终 | 56 → 82 | 新增模型专项 10 + 安全专项 16，未删除旧断言 |
| Batch 04 | 37 | 含 21 契约 + 16 安全 |
| Batch 05 | 54 | 含 27 + 9 + 18 |
| 收尾 | 15 | 新增人工评价与门禁绑定核验 |

**无删除断言、无降低标准、无 Mock 替代真实执行。**

---

## 4. 实体证据索引（可在库中复查）

| 证据 | 查询方式 |
|---|---|
| 真实 Run | `SELECT status, usage FROM ai_runs ORDER BY created_at DESC` |
| 评测实验 | `SELECT business_number, status, summary FROM ai_eval_experiments` |
| 单样本结果 | `SELECT status, human_verdict FROM ai_eval_results` |
| 门禁证据 | `SELECT passed, fingerprint, policy_version FROM ai_quality_checks` |
| 候选采用 | `SELECT status, adopted_refs FROM ai_business_candidates` |
| Builder Run | `SELECT business_number, status FROM ai_builder_runs` |
| 事件 | `SELECT type, seq FROM ai_run_events WHERE run_id = '...'` |

---

## 5. 复现命令

```bash
cd poc/ai-hub
set -a; . /tmp/gate02r-env.sh; . .env.llm; set +a
export VERIX_BUILDER_MODEL="$LLM_MODEL" VERIX_BUILDER_BASE_URL="$LLM_BASE_URL"
python experiments/<script>.py      # 需 Worker + Beat 运行
```

前置：隔离容器 `verix-poc-pg/mq/redis`、迁移到 head、Worker 订阅 `maintenance,health`。

---

## 6. 未验证范围（NOT RUN）

| 项 | 说明 |
|---|---|
| 前端交互验证 | 未开发前端 |
| 真实业务采用 | BLOCKED（业务模块缺失） |
| 生产环境部署验证 | 未部署 |
| 多 Worker 并发压测 | 仅单 Worker |
| 第三方 AI 生态接入 | 未实现 |