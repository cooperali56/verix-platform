# VERIX AI Hub — Backend Final Closeout 报告

> 日期：2026-12-09
> 范围：Batch 01—05 收尾归档、证据核对、文档统一、前端交接、Git 基线准备
> 未启动 Batch 06，未开发前端，未部署，未执行任何 Git 写操作

---

## 1. 后端最终交付结论

**在用户授权的后端范围内，AI Hub 后端基线验收完成。**

| 领域 | 状态 |
|---|---|
| AI Hub Core Backend | **PASS** |
| AI Builder | **PASS** |
| Business Integration Infrastructure | **PASS** |
| Quality & Observability | **PASS** |
| Real Business Integration | **BLOCKED**（业务模块缺失） |
| Frontend Integration | **DEFERRED**（未开发） |
| External AI Ecosystem | **DEFERRED** |
| Sandbox Execution | **DEFERRED** |

未将测试夹具冒充业务采用，未修改历史 BLOCKED 记录，未降低任何门禁。

---

## 2. 实际验收结果（本次真实执行）

| 验收集 | 断言 | 结果 | 执行时间 |
|---|---|---|---|
| Batch 02 主验收 | 23 | PASS | 本次 |
| Batch 02 补充 | 6 | PASS | 本次 |
| Batch 02 取消/SSE | 15 | PASS | 本次 |
| Batch 02 完整性 | 12 | PASS | 本次 |
| Batch 02 模型专项 | 10 | PASS | 本次 |
| Batch 02 安全专项 | 16 | PASS | 本次 |
| Batch 03 E2E-01 | 14 | PASS | 本次 |
| Batch 03 E2E-02/03/04/06 | 17 | PASS | 本次 |
| Batch 03 E2E-05 | 12 | PASS | 本次 |
| Batch 04 集成契约 | 21 | PASS | 本次 |
| Batch 04 安全/业务阻塞 | 16 | PASS | 本次 |
| Batch 05 评测/回归/门禁 | 27 | PASS | 本次 |
| Batch 05 Builder 优化 | 9 | PASS | 本次 |
| Batch 05 可靠性/安全 | 18 | PASS | 本次 |
| **收尾专项（新增）** | **15** | **PASS** | 本次 |
| **合计** | **231** | **231 PASS / 0 FAIL** | — |

自动化与静态门禁（本次执行）：

| 检查 | 结果 |
|---|---|
| `ruff check .` | All checks passed |
| `ruff format --check .` | 133 files already formatted |
| `pytest -q` | **96 passed** |
| `pyright` | 0 errors, 0 warnings |
| `lint-imports` | 13 contracts kept, 0 broken |
| `alembic upgrade head`（空库 `verix_final`） | PASS（head=`0018_ai_human_review`） |
| `alembic check`（空库 + 现有库） | No new upgrade operations detected |
| `pip-audit` | No known vulnerabilities |

**NOT RUN**：前端交互验证、生产部署验证、多 Worker 压测、真实业务采用（BLOCKED）、第三方生态接入。

---

## 3. 本次证据核对结论

按用户列出的 8 项逐条核对：

| # | 核对项 | 结论 | 处理 |
|---|---|---|---|
| 1 | 门禁不会因部分样本错误通过 | **发现缺口** | 已修复：新增 `not_run > 0` 与样本数×重复数覆盖校验 |
| 2 | Human Review 有真实提交/权限/持久化/状态转换 | **发现缺失** | 已实现完整能力（见 §4） |
| 3 | 证据绑定草稿修订/依赖/模型/Dataset/Evaluator/策略版本 | **发现部分缺失** | 已修复：指纹纳入依赖快照与模型配置 |
| 4 | 五类 Run 状态语义一致 | **符合** | 均已验证（共用 `ai_runs`，Builder 独立表同名枚举） |
| 5 | 正式环境不加载测试 Fixture | **符合** | `/adapters` 为空；模块入口不导入夹具；单测守护 |
| 6 | 采用并发与部分失败边界明确 | **符合** | 行锁 + 幂等 + 409 未就绪 + 状态三元分离 |
| 7 | 原始断言与最终报告可追溯 | **已补全** | 新增 `docs/ai-hub/EVIDENCE_MAP.md` |
| 8 | 延期与阻塞记录准确 | **符合** | README/FINAL_ACCEPTANCE/DELIVERY 三处一致 |

---

## 4. 发现及修复的缺陷（本次 4 项）

### 4.1 门禁可通过"部分样本"错误放行（安全/一致性缺陷）

- **问题**：`QualityGate.evaluate` 仅要求 `executed > 0` 且通过率达标，未校验是否执行了数据集全部样本。
- **修复**：新增 `not_run > 0` 拒绝与 `executed >= samples × repetitions` 覆盖校验，返回
  `incomplete_coverage`。
- **证据**：`closeout_e2e`「存在未执行样本时门禁拒绝（incomplete_coverage）」PASS。

### 4.2 人工评价仅占位，无真实提交能力

- **问题**：`human` 评测器只产出 `pending_human`，无提交接口、无持久化、无状态转换。
- **修复**：
  - 迁移 `0018_ai_human_review`：`ai_eval_results` 增加 `human_verdict/human_score/human_reason/reviewed_by/reviewed_at`；
    新增权限 `ai:eval:review`（默认授予超级管理员）。
  - `submit_human_review`：行锁 + 仅 `pending_human` 可评价 + 状态转换 `pending_human → passed | quality_failed`
    + 重新聚合实验汇总（保持口径一致）。
  - API：`POST /api/v1/ai/eval/results/{result_id}/review`。
- **证据**：`closeout_e2e` 4 项 PASS（无权限 403、提交成功、重复评价 422、不通过转 quality_failed、汇总重聚合）。

### 4.3 质量证据未绑定模型配置与依赖快照

- **问题**：指纹只含 capability 与资产最新版本，更换模型发布仍可通过（实测 200）。
- **修复**：指纹纳入 `published_version` + `dependencies` + `published_asset_version` + `model_resource_id`；
  发布时以请求的 `model_resource_id` 计算指纹。
- **附带修复**：`ai_hub/api.py` 发布调用遗漏传 `model_resource_id`（导致判定反转）。
- **证据**：`closeout_e2e`「未评测模型发布被拒绝 422」「模型匹配放行 200」PASS。

### 4.4 断言计数与证据映射缺统一入口

- **问题**：82/43/37/54 分散在各批次报告，缺统一映射。
- **修复**：新增 `docs/ai-hub/EVIDENCE_MAP.md`。

**其余 5 项核对未发现缺陷，未做改动。**

---

## 5. 最终模块清单

`apps/backend/src/verix/modules/ai_hub/`（20 个源文件）：

| 文件 | 职责 |
|---|---|
| `api.py` | Batch 02 HTTP（资产/能力/资源/Run/SSE） |
| `application.py` | AssetService / CapabilityService / ResourceService / RunService |
| `contracts.py` / `domain.py` / `models.py` | 契约、领域枚举、ORM |
| `providers.py` / `registry.py` / `runtime.py` | Provider、注册表、执行与事件 |
| `native_tools.py` / `mcp_registry.py` | 原生工具、MCP 受控注册 |
| `builder.py` / `builder_api.py` / `builder_tools.py` | Builder 编排、API、14 个工具 |
| `scenes.py` / `scene_catalog.py` | Scene 定义与注册表 |
| `integration.py` / `integration_api.py` | 绑定/执行/采用/反馈/溯源与 API |
| `business_adapters.py` | 业务 Saver 注册处 |
| `integration_fixture.py` | **测试夹具**（正式环境不加载） |
| `evaluators.py` | 五类评测器 |
| `evaluation.py` / `evaluation_api.py` | 数据集/实验/回归/门禁/统计与 API |

**API 总数：52 个 AI 端点**（Batch 02: 16 · Builder: 9 · Integration: 11 · Eval: 16），
全站共 98 条路由。

---

## 6. 数据库迁移与权限清单

| 迁移 | 内容 |
|---|---|
| `0012` | 资产/版本/能力/资源（9 表） |
| `0013` | Run 事件 |
| `0014` | `ai:network:private` |
| `0015` | Builder（5 表 + WSP/ABR/ABP 序列 + `ai:builder:use`） |
| `0016` | 业务集成（4 表 + BCN/BFB 序列 + 6 权限） |
| `0017` | 评测（8 表 + DS/EVL/EXP/QPL 序列 + 5 权限） |
| `0018` | 人工评价 5 字段 + `ai:eval:review` |

当前 head：`0018_ai_human_review`（空库与现有库均验证）。

AI Hub 权限共 **23** 项：资产 2、能力 2、资源 2、运行 3、网络 1、Builder 1、
场景 3、候选 2、反馈 1、评测 4、质量 2。

---

## 7. 最终文档索引

| 文档 | 内容 |
|---|---|
| `docs/ai-hub/README.md` | **统一入口**：架构、资产、资源、Provider、Builder、集成、评测、数据模型、权限、安全、启动、验收、限制、延期 |
| `docs/ai-hub/FRONTEND_HANDOFF.md` | **前端接入总索引**：52 端点、权限、状态、错误、SSE、分页、限制、OpenAPI 获取 |
| `docs/ai-hub/EVIDENCE_MAP.md` | 231 断言 ↔ 脚本 ↔ 证据文件映射、口径变更记录、复现命令 |
| `docs/ai-hub/batch-02/{DESIGN,API,BATCH_02_DELIVERY,BATCH_02R_DELIVERY,GATE_02_FINAL}.md` | 核心运行时 |
| `docs/ai-hub/batch-03/{DESIGN,API,BATCH_03_DELIVERY}.md` | Builder |
| `docs/ai-hub/batch-04/{DESIGN,API,BATCH_04_DELIVERY}.md` | 业务集成 |
| `docs/ai-hub/batch-05/{DESIGN,API,BATCH_05_DELIVERY,FINAL_BACKEND_ACCEPTANCE,BUSINESS_INTEGRATION_GUIDE}.md` | 评测与最终验收 |

共 32 个 Markdown 文件、约 7 860 行。

---

## 8. 前端启动及接入指南（摘要）

```bash
# 后端（本地）
cd apps/backend && ../../.venv/bin/alembic -c alembic.ini upgrade head
uv run --package verix uvicorn verix.main:app --reload --port 8080

# Worker + Beat（需要 AI 执行时）
celery --app=verix.workers.celery_app:app worker --pool=solo -Q maintenance,health
celery --app=verix.workers.celery_app:app beat
```

- OpenAPI：`GET http://127.0.0.1:8080/api/v1/openapi.json`
- 健康检查：`/api/v1/health/live`、`/api/v1/health/ready`
- 鉴权：`Authorization: Bearer <token>`；除场景目录外均需 `project_id`
- SSE 需 `fetch` + `ReadableStream`（`EventSource` 不能带 header）

完整矩阵见 `FRONTEND_HANDOFF.md`。

---

## 9. 后续业务模块接入指南（摘要）

五步：**声明 Scene → 实现 Context Provider → 实现 BusinessOutputSaver →
配置 Binding → 执行/采用/反馈**。

必要条件：业务领域服务具备项目与字段级授权、自有 Schema 校验、返回真实对象 ID；
`is_test_fixture=False`；`/adapters` 出现生产条目。
满足后可将 Gate 04-Business 从 BLOCKED 更新为 PASS。

详见 `batch-05/BUSINESS_INTEGRATION_GUIDE.md`。

---

## 10. 代码及依赖统计

| 类别 | 规模 |
|---|---|
| 新增源文件（ai_hub 12 个） | 4 553 行 |
| 新增迁移（0015—0018） | 729 行 |
| 新增测试（3 个文件） | 729 行 |
| 文档（32 个 md） | 7 862 行 |
| 测试数量 | 96 passed |
| 新增第三方依赖 | **0** |

---

## 11. 已知限制与延期功能

**限制**：真实业务闭环 BLOCKED；成本 unknown；人工评价无 UI；事件上限 500（关键事件除外）；
Builder Debug 240s 墙钟；单 Worker 并发受限；SSRF 毫秒级 TOCTOU。

**延期**：AI Hub 前端、真实业务模块、完整 RAG/向量库、OpenSandbox、第三方 AI 生态、
对外 MCP Server、独立观测服务、模型训练/微调、无人监督自动发布、人工评价 UI、成本估算。

---

## 12. Git 工作区状态（未执行任何写操作）

- 分支 `dev`，HEAD `b1e9dff`（Batch 02 提交，未变）
- 工作区：**14 个已修改**、**26 个未跟踪**
- 未跟踪中包含**不属于本任务的** `docs/ai-hub/batch-02-f/`（前端 Batch 02-F 规划文档，保持不动）
- `poc/ai-hub/.env.llm`、`.venv/`、`*.db` 被 `poc/ai-hub/.gitignore` 正确忽略
- 敏感扫描：待提交 `.py`/`.md` **未发现明文 Key/密码/Token**
- 迁移顺序连续（0012→0018），无跳号、无重复 revision

---

## 13. 建议提交清单与 commit message

### 建议纳入提交

**产品代码（12 个新增 + 9 个修改）**

```
apps/backend/src/verix/modules/ai_hub/builder.py
apps/backend/src/verix/modules/ai_hub/builder_api.py
apps/backend/src/verix/modules/ai_hub/builder_tools.py
apps/backend/src/verix/modules/ai_hub/scenes.py
apps/backend/src/verix/modules/ai_hub/scene_catalog.py
apps/backend/src/verix/modules/ai_hub/integration.py
apps/backend/src/verix/modules/ai_hub/integration_api.py
apps/backend/src/verix/modules/ai_hub/business_adapters.py
apps/backend/src/verix/modules/ai_hub/integration_fixture.py
apps/backend/src/verix/modules/ai_hub/evaluators.py
apps/backend/src/verix/modules/ai_hub/evaluation.py
apps/backend/src/verix/modules/ai_hub/evaluation_api.py
apps/backend/src/verix/modules/ai_hub/{__init__,api,application,models,providers,runtime}.py
apps/backend/src/verix/main.py
apps/backend/src/verix/modules/identity/permissions.py
apps/backend/src/verix/workers/ai_tasks.py
apps/backend/migrations/env.py
```

**迁移（4 个）**

```
apps/backend/migrations/versions/0015_ai_builder.py
apps/backend/migrations/versions/0016_ai_business_integration.py
apps/backend/migrations/versions/0017_ai_evaluation.py
apps/backend/migrations/versions/0018_ai_human_review.py
```

**测试（3 新增 + 2 修改）**

```
apps/backend/tests/test_ai_builder.py
apps/backend/tests/test_ai_integration.py
apps/backend/tests/test_ai_evaluation.py
apps/backend/tests/test_ai_hub.py
apps/backend/tests/test_api.py
```

**文档（docs/ai-hub，除 batch-02-f/）**

```
docs/ai-hub/README.md
docs/ai-hub/FRONTEND_HANDOFF.md
docs/ai-hub/EVIDENCE_MAP.md
docs/ai-hub/batch-02/BATCH_02R_DELIVERY.md
docs/ai-hub/batch-03/
docs/ai-hub/batch-04/
docs/ai-hub/batch-05/
```

**PoC（建议只提交脚本与摘要，不提交日志/虚拟环境/数据库）**

```
poc/ai-hub/.gitignore
poc/ai-hub/experiments/*.py
poc/ai-hub/evidence/*_summary.json
```

### 明确排除

- `docs/ai-hub/batch-02-f/`（他人在办前端任务）
- `poc/ai-hub/.env.llm`（已忽略，含凭据）
- `poc/ai-hub/.venv/`、`.pip-cache/`、`*.db`（已忽略）
- `poc/ai-hub/evidence/*.log`（运行日志，体积大且无追溯价值）

### 建议提交划分

**Commit 1 — Batch 03 AI Builder**

```
feat(ai-hub): 实现 AI Builder 系统 Agent、工作空间与发布准备

- 内置系统 Agent（平台指令 + 14 个受控 Tool），模型配置独立可切换
- 工作空间/多轮会话/资产集合/发布计划，支持刷新恢复
- 草稿乐观并发（expected_version）与计划失效机制
- 调试内联执行（独立真实 Run），避免单 Worker 自等待死锁
- Builder API 9 端点 + SSE，复用 Batch 02 事件协议
- 迁移 0015：5 表 + WSP/ABR/ABP 序列 + ai:builder:use
```

**Commit 2 — Batch 04 业务集成基础设施**

```
feat(ai-hub): 增加 Scene/Binding 业务集成基础设施

- 代码受控 Scene 注册（testcase.generate / api.test.execute）
- 项目级 Capability 绑定，保守 Schema 兼容校验与执行期复检
- Domain Context Provider / Business Tool Adapter 框架（R2/R3 默认拒绝）
- 声明式 Output Mapping 与候选采用（幂等、业务未就绪 409）
- 反馈与按业务对象溯源
- 迁移 0016：4 表 + BCN/BFB 序列 + 6 权限
- BIZ-01/02 真实业务闭环标记 BLOCKED（业务模块缺失）
```

**Commit 3 — Batch 05 评测、质量门禁与观测**

```
feat(ai-hub): 增加评测数据集、实验、质量门禁与运行观测

- 版本化 Dataset / Five Evaluators（含 Agno AgentAsJudgeEval）
- Experiment 真实批量执行、预算夹紧、取消与部分失败统计
- 版本回归比较（同数据集 + 同评测器签名）
- 质量发布门禁：证据指纹绑定草稿/依赖/模型/策略版本
- 人工评价闭环（ai:eval:review，pending_human 状态转换）
- 运行统计全量聚合，Token 未知与成本 unknown 明确表达
- 迁移 0017/0018：8 表 + 4 序列 + 6 权限
```

**Commit 4 — 文档与验收证据**

```
docs(ai-hub): 补充 Batch 03-05 设计/API/交付文档与统一索引

- 统一入口 README（架构/数据模型/权限/安全/启动/限制）
- 前端交接索引（52 端点矩阵、SSE、分页、状态枚举）
- 证据映射（231 断言 ↔ 脚本 ↔ 证据）
- 业务接入指南（Scene/Context/Saver/Adoption 五步）
- 勘误 Batch 02-R 断言计数（86→56，加法笔误）
```

---

## 14. 后端正式基线建立条件

满足以下全部条件即可建立正式基线：

| 条件 | 当前状态 |
|---|---|
| 全部质量门禁通过（ruff/format/pyright/pytest/import-linter/alembic/pip-audit） | ✅ |
| 231 项真实验收断言 PASS | ✅ |
| 迁移可从空库升级且无漂移 | ✅ |
| 无明文凭据进入提交范围 | ✅ |
| 文档索引与前端交接就绪 | ✅ |
| 用户明确授权提交 | ⏳ **待授权** |
| 提交后 CI 与 pre-commit 通过 | ⏳ 待执行 |

**未获授权前不执行 `git add` / `commit` / `push` / `merge` / `reset` / `clean` / 部署。**

---

## 15. 结论

后端在授权范围内已完成并自证：功能、契约、质量、安全、观测、文档六项齐备，
231 项真实验收断言全部通过，本次核对发现并修复 3 个真实缺陷（门禁覆盖、人工评价、证据绑定），
未降低标准、未新增非必要功能、未触碰他人工作区。

已停止，等待用户授权提交代码。