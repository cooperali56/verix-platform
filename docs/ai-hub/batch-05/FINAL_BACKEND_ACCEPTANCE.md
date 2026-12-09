# VERIX AI Hub — Batch 01—05 最终后端验收

> 日期：2026-12-09
> 范围：AI Hub 授权范围内全部后端能力
> 结论：**后端基线在授权范围内验收完成**（PASS）；真实业务集成 BLOCKED、前端与外部生态 DEFERRED

---

## 1. 总览

| 批次 | 主题 | 断言 | 结果 |
|---|---|---|---|
| 01 | 仓库审计 + Agno/AgentOS/OpenSandbox PoC | — | PASS |
| 01-R | 补充验证（真实模型/AI 造 AI/隔离/版本锁/评测/Provider 替换/依赖安全） | — | PASS |
| 02 | Core Foundation & Runtime | 82 | PASS |
| 03 | AI Builder & Conversational Asset Construction | 43 | PASS |
| 04 | Business Integration & Capability Consumption | 37 | PASS（Core）/ BLOCKED（Business） |
| 05 | Quality, Evaluation, Observability & Final Acceptance | 54 | PASS |
| **合计** | | **216** | **216 PASS / 0 FAIL** |

（Batch 01/01-R 为 PoC 与补充验证，未计入断言总数。）

---

## 2. 能力矩阵

| 能力 | 状态 | 证据 |
|---|---|---|
| 六类 AI 资产 + 版本管理 | **PASS** | Batch 02/03 |
| Capability 正式发布 + 依赖快照 | **PASS** | Batch 02 |
| 模型/HTTP/MCP 资源管理 + SSRF | **PASS** | Batch 02 |
| Agno / Direct Provider | **PASS** | Batch 02 |
| 统一 Runtime / TaskRun / Celery | **PASS** | Batch 02 |
| Run Cancel / SSE / Trace | **PASS** | Batch 02 |
| AI Builder（系统 Agent + 14 工具） | **PASS** | Batch 03 |
| Workspace / 多轮会话 / 草稿变更 | **PASS** | Batch 03 |
| 调试与有限自动修正 | **PASS** | Batch 03 |
| 发布准备（不自动发布） | **PASS** | Batch 03 |
| Scene Registry / Binding / Integration Service | **PASS** | Batch 04 |
| Context Provider / Business Tool Adapter 框架 | **PASS** | Batch 04 |
| Output Mapping / Result Adoption / Feedback / Trace | **PASS** | Batch 04 |
| 版本化 Dataset | **PASS** | Batch 05 |
| 五类 Evaluator（含真实 LLM Judge） | **PASS** | Batch 05 |
| Experiment 批量执行 / 预算 / 取消 | **PASS** | Batch 05 |
| 版本回归与退化样本定位 | **PASS** | Batch 05 |
| 质量发布门禁（指纹失效） | **PASS** | Batch 05 |
| 运行观测与统计 | **PASS** | Batch 05 |
| Builder 基于评测证据优化 | **PASS** | Batch 05 |

---

## 3. 架构总图

```
                    ┌─────────────────────────────┐
  业务模块/前端 ───▶ │  /ai/builder/*   /ai/integration/*   /ai/eval/*   │
                    └──────────────┬──────────────┘
                                   │（RBAC + 项目归属 + 审计）
        ┌──────────────────────────┼──────────────────────────┐
        ▼                          ▼                          ▼
  Builder 编排              Integration Service          评测/观测
  （系统 Agent）            （Scene/Binding/Adopt）       （Dataset/Eval/Exp/Gate）
        └──────────────────────────┼──────────────────────────┘
                                   ▼
                    既有运行时：Provider(Agno) · ai_runs · ai_run_events
                                TaskRun · Celery · PostgreSQL
```

未新增第二套执行引擎、调度器、事件协议、权限系统。

---

## 4. 数据模型总览（0001—0017）

| 领域 | 表数 | 说明 |
|---|---|---|
| identity / projects / tasks / audit / system | 既有 | 未改造 |
| AI 资产与运行（Batch 02） | 9 | assets/versions/capabilities/runs/events/resources |
| Builder（Batch 03） | 5 | workspaces/assets-set/messages/runs/plans |
| 业务集成（Batch 04） | 4 | bindings/candidates/links/feedback |
| 评测与门禁（Batch 05） | 8 | datasets/versions/samples/evaluators/experiments/results/policies/checks |
| **合计新增** | **26** | 全部有明确必要性说明 |

业务编号前缀：USR/ROL/RUN/PRJ/AST/CAP/RES/AIR/WSP/ABR/ABP/BCN/BFB/DS/EVL/EXP/QPL。

---

## 5. 真实验收证据（非 Mock）

| 证据类型 | 内容 |
|---|---|
| 真实模型 | DeepSeek（OpenAI 兼容端点），Token 用量落库 |
| 真实 Worker | Celery + RabbitMQ + Beat，隔离容器 PG/Redis/MQ |
| AI 创建 AI | Batch 03 E2E-01：Builder 搜索复用 → 创建 → 发布 → 执行 |
| 真实评测 | Batch 05 E2E-01：4 样本 × 4 评测器（含 LLM Judge） |
| 版本回归 | E2E-02：同数据集/同评测器比较，退化样本定位 |
| 质量门禁 | E2E-03：不达标拒绝、失败不误判、草稿变更失效、授权后放行 |
| Builder 优化 | E2E-04：失败证据 → 草稿 → 回归 1.0 |
| 可靠性 | E2E-05：取消、部分失败、预算、跨项目、撤权 |

---

## 6. 安全基线

| 控制 | 验证 |
|---|---|
| RBAC + 项目隔离 | 全部批次 403 断言 |
| 撤权即时生效 | Batch 05 E2E-05 |
| 正式版本不可变 | asset/capability/dataset 版本断言 |
| 依赖快照锁定 | Batch 02/03 |
| 凭据不落库、不返回 | 全部 E2E 无 `sk-` 泄漏 |
| SSRF | 私网/回环/元数据 422 |
| MCP 受控 | 任意 command 拒绝 |
| 脚本执行 | 一律 422 |
| Builder 边界 | 工具面无 publish，草稿预算限制 |
| 质量门禁防绕过 | 策略权限 + 草稿指纹失效 |
| Prompt Injection | Judge 输入包裹为不可信数据 |
| 非幂等副作用 | R2/R3 默认拒绝，评测禁用副作用工具 |

---

## 7. 已知限制（如实记录）

1. **真实业务闭环 BLOCKED**：无需求/测试用例/接口测试领域模块。
2. **前端未开发**：Batch 02-F 待授权。
3. **成本为 unknown**：无可靠价格源，不硬编码估算。
4. **人工评价仅后端状态**：无审核 UI/流程引擎。
5. **事件保留上限 500**：关键事件不受限。
6. **Builder 内联 Debug**：受 240s 墙钟约束。
7. **SSRF TOCTOU**：毫秒级窗口，靠发布校验 + 执行复核 + 不跟随重定向缓解。
8. **单 Worker 执行**：评测并发受限于部署并发度。

---

## 8. 交付文档索引

| 文档 | 内容 |
|---|---|
| `docs/ai-hub/batch-01/` | PoC 与初步验证 |
| `docs/ai-hub/batch-02/DESIGN.md` / `API.md` | 核心运行时设计/API |
| `docs/ai-hub/batch-03/DESIGN.md` / `API.md` | Builder 设计/API |
| `docs/ai-hub/batch-04/DESIGN.md` / `API.md` | 业务集成设计/API |
| `docs/ai-hub/batch-05/DESIGN.md` / `API.md` | 评测与观测设计/API |
| `docs/ai-hub/batch-05/BUSINESS_INTEGRATION_GUIDE.md` | 真实业务接入指南 |
| 各批次 `*_DELIVERY.md` | 交付报告 |

---

## 9. 最终结论

```
AI Hub Core Backend            PASS
AI Builder                     PASS
Business Integration (Core)    PASS
Quality & Observability        PASS
Real Business Integration      BLOCKED（业务模块缺失）
Frontend Integration           DEFERRED
External AI Ecosystem          DEFERRED
Sandbox Execution              DEFERRED
```

**在用户授权的后端范围内，AI Hub 基线验收完成。**
不自称真实业务集成、前端或已延期功能已完成。等待最终人工审查与新批次授权。