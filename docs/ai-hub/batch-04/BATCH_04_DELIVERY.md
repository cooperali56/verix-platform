# Batch 04 — 业务集成交付报告

> 日期：2026-12-09 · 仅执行 Batch 04 后端
> **Batch 04 验收：37 项断言 → 37 PASS / 0 FAIL**
> **Gate 04：BLOCKED**（集成基础设施与契约验证 PASS，真实业务闭环因业务模块缺失 BLOCKED）

---

## 1. 当前真实业务模块成熟度矩阵

前置审查基于实际代码，**不以规划名称假定实现**。

| 业务能力 | 后端模块 | 数据表 | 领域服务 | 前端 | 结论 |
|---|---|---|---|---|---|
| 需求管理 | ✗ 不存在 | ✗ | ✗ | ✗ | **未实现** |
| 测试用例管理（创建/查询/草稿） | ✗ 不存在 | ✗ | ✗ | ✗ | **未实现** |
| 接口测试执行（真实请求/结果） | ✗ 不存在 | ✗ | ✗ | ✗ | **未实现** |
| 业务任务关联 | △ 仅通用 `TaskRun`（平台任务） | ✓ task_runs | ✓ 通用 | — | **仅平台级，无业务任务语义** |
| 审批机制 | ✗ 不存在 | ✗ | ✗ | ✗ | **未实现** |
| 业务反馈/采用记录 | ✗ 不存在 | ✗ | ✗ | ✗ | **本批次新建（AI Hub 侧）** |

实际存在的模块：`identity`、`projects`、`tasks`、`audit`、`system`、`ai_hub`。
数据表共 26 张（迁移 0016 后），**无任何 testcase / requirement / apitest 表**。

### 结论

- **BIZ-01（测试用例智能生成）真实业务闭环：BLOCKED**
- **BIZ-02（接口测试智能执行）真实业务闭环：BLOCKED**
- 集成基础设施（Scene/Binding/Context/Tool/Mapping/Adoption/Feedback/Trace）已完成并通过契约与真实 Runtime 验证。

---

## 2. Task A—J 逐项结果

| Task | 范围 | 状态 | 说明 |
|---|---|---|---|
| A | Scene Registry | **PASS** | 代码受控注册，3 个内置场景，契约版本/风险/采用策略齐备 |
| B | Capability Binding | **PASS** | 项目级绑定、兼容性校验、revision、停用/失效检测 |
| C | 统一 Integration Service | **PASS** | 执行/查询/采用/反馈/溯源；复用 `ai_runs` 与事件 |
| D | Domain Context Provider | **PASS**（框架）/ **BLOCKED**（真实业务） | 提供者协议 + 夹具实现；真实业务提供者随业务模块 |
| E | Business Tool Adapter | **PASS**（框架） | R0/R1 允许，R2/R3 注册即拒绝（审批未就绪） |
| F | Output Mapping & Adoption | **PASS** | 声明式映射、契约校验、幂等采用、状态分离 |
| G | 业务反馈与溯源 | **PASS** | BFB 反馈 + 按业务对象反查 Run/Scene/版本 |
| H | BIZ-01 测试用例生成 | **BLOCKED** | Scene 契约就绪；业务保存适配器未注册 |
| I | BIZ-02 接口测试执行 | **BLOCKED** | 不得由模型模拟 HTTP 响应；执行服务缺失 |
| J | API 与安全验收 | **PASS** | 11 端点 + 37 项断言 |

---

## 3. Scene 与 Capability Binding 架构

见 [`DESIGN.md`](DESIGN.md)。要点：

- Scene 是**代码注册的业务契约**，不是 AI 资产，不携带模型/凭据。
- 绑定只接受**已发布** Capability，且必须通过保守的 Schema 兼容判定。
- 执行时重新校验（绑定存在 / Capability 启用 / 版本有效），不静默切换。
- 历史 Run 锁定 `capability_version`，绑定变更不影响已有 Run（已实测）。

**兼容规则**（无法证明即拒绝）：类型集合一致、必填属性存在且递归兼容、
数组 items 兼容、Scene 必填字段在 Capability 中也必填；额外字段允许。

---

## 4. 内部 Integration Service 契约

| 职责 | 实现 |
|---|---|
| 注册/查询 Scene | `scenes.register/get/all_scenes`、`scene_catalog` |
| 查询兼容 Capability | `BindingService.list_compatible` |
| 解析生效绑定 | `BindingService.current` / `check_effective` |
| 执行 Scene | `integration.execute_scene` |
| 查询 Run/输出 | 复用 `/ai/runs/{id}` |
| 订阅事件 | 复用 `/ai/runs/{id}/events` |
| 取消 | 复用 `/ai/runs/{id}/cancel` |
| 提交反馈 | `integration.submit_feedback` |

**不新增 Run 状态机**：Scene 执行直接创建 `ai_runs`，状态与 Batch 02 完全一致。

---

## 5. Context Provider 与 Business Tool Adapter

### Context Provider

```python
class DomainContextProvider(Protocol):
    scene_key: str
    async def load(*, project_id, actor_id, request) -> ContextData
```

- 只返回 `values` + `sources`（来源版本），不直接读业务库。
- 无提供者且 Scene 声明了业务上下文要求 → **拒绝执行**（422），不静默降级。
- 测试夹具 `FixtureContextProvider` 仅回显请求中的 requirement，并标注来源 `fixture:request`。

### Business Tool Adapter

- 注册时按风险分级：R2/R3 **注册即拒绝**（审批机制未就绪）。
- 工具必须调用业务领域服务、继承 Principal、参数校验、审计。
- 不可绕过 MCP 注册、SSRF、脚本执行限制（已实测保持有效）。

---

## 6. Output Mapping 与 Result Adoption

| 阶段 | 实现 |
|---|---|
| 结构化输出 | Capability `output_schema` 由 Runtime 强制 |
| Scene 契约校验 | `validate_payload`（真实数据校验，非 schema 对比） |
| 映射 | `extract_items`：`items_path` + `field_map` + `required_fields`，缺必填即丢弃 |
| 候选 | `ai_business_candidates`（pending/partial/applied/rejected） |
| 采用 | 调用 `BusinessOutputSaver` → `ai_business_links` 记录真实对象 |
| 状态分离 | 业务保存失败不回写 Run；Run 成功不等于采用成功 |

**幂等**：候选 `(actor_id, idempotency_key)` 唯一；重复采用返回同一业务对象（实测 count=1）。

---

## 7. BIZ-01 / BIZ-02 实际完成情况

| 场景 | 契约 | 绑定校验 | 真实执行 | 业务保存 | 结论 |
|---|---|---|---|---|---|
| `testcase.generate` | ✅ 完整 input/output Schema | ✅ 严格（不匹配 422） | ✅ 可执行（AI 真实产出） | ❌ 适配器未注册 | **BLOCKED** |
| `api.test.execute` | ✅ 完整 Schema | ✅ | ❌ 需真实接口执行服务 | ❌ | **BLOCKED** |

实测：`BIZ-01 采用路径明确 BLOCKED`，错误信息
`业务模块未就绪：testcase 的业务保存适配器未注册`；`/adapters` 中生产场景不出现。

---

## 8. 真实业务执行及业务保存证据

| 证据 | 内容 | 性质 |
|---|---|---|
| Scene 真实执行 | `run_id` 成功、`capability_version` 锁定 | **真实**（DeepSeek 模型） |
| 候选生成 | `items=1, status=pending` | **真实** |
| 采用落库 | `ai_fixture.objects` 出现真实行 | **测试夹具**（明确标注） |
| 重复采用幂等 | `count=1` | **真实** |
| 生产业务保存 | 无 | **BLOCKED** |

---

## 9. 测试 Fixture 与生产实现的明确区分

| 机制 | 标识 |
|---|---|
| `test.integration.echo` Scene | `module="ai_hub_test_fixture"`，notes 标注"不得作为真实业务集成证据" |
| `FixtureSaver` | `is_test_fixture=True`，`/adapters` 显式返回 |
| `ai_fixture.objects` | **独立 schema**，不进生产迁移，测试脚本自建 |
| 生产场景保存 | 故意不注册 → 采用返回 409 BLOCKED |

---

## 10. 新增 API、权限及示例

见 [`API.md`](API.md)。11 个端点：

`GET /scenes`、`GET /scenes/{key}/capabilities`、`POST /bindings`、
`GET /bindings/{key}`、`POST /scenes/{key}/execute`、`GET /candidates/{id}`、
`POST /candidates/{id}/adopt`、`POST /candidates/{id}/reject`、
`POST /feedback`、`GET /trace`、`GET /adapters`。

新增 6 权限：`ai:scene:read|bind|execute`、`ai:candidate:read|adopt`、`ai:feedback:write`。

---

## 11. 前端接入说明

见 `API.md` §11。核心：

1. 业务按钮 → `POST /scenes/{key}/execute` + `Idempotency-Key`。
2. 进度复用 Batch 02 SSE（`fetch` + `ReadableStream`）。
3. 预览 `candidate.items`，支持 `indexes` 部分采用。
4. **409 必须显示为"业务模块未就绪"**，不能显示成功。
5. 溯源页用 `GET /trace` 展示 Run / Capability 版本 / 反馈。

---

## 12. 安全及权限验证（16 项）

| 断言 | 结果 |
|---|---|
| 跨项目读取绑定 / 执行场景 | PASS（403） |
| 撤权后执行与绑定立即被拒 | PASS（403） |
| 未绑定场景执行 | PASS（403） |
| 未注册 Scene | PASS（422） |
| Capability 停用后新执行被拒（不静默切换） | PASS（422） |
| 已生成候选在资源变更后仍可查询 | PASS |
| 重复采用幂等 | PASS |
| 已拒绝候选不能采用 | PASS |
| 生产场景无保存适配器 | PASS |
| 采用路径明确 BLOCKED | PASS |
| 脚本执行 / SSRF / MCP 任意命令仍被拒 | PASS（422） |

**无凭据泄漏**：Scene/绑定/候选响应不含 API key（单元与 E2E 均已校验）。

---

## 13. 版本稳定性与幂等性

| 断言 | 结果 |
|---|---|
| 绑定只接受已发布版本 | PASS |
| Run 锁定 `capability_version` | PASS |
| 绑定切换后新 Run 使用新 Capability、历史 Run 不变 | PASS |
| 同一 Idempotency-Key 返回同一候选 | PASS |
| 重复采用不重复写业务数据 | PASS |

---

## 14. 新增表、依赖、文件及代码量

**依赖**：无新增。

| 文件 | 行数 |
|---|---|
| `ai_hub/scenes.py` | 222 |
| `ai_hub/scene_catalog.py` | 173 |
| `ai_hub/integration.py` | 709 |
| `ai_hub/integration_api.py` | 156 |
| `ai_hub/business_adapters.py` | 52 |
| `ai_hub/integration_fixture.py` | 96 |
| `migrations/versions/0016_ai_business_integration.py` | 187 |
| `tests/test_ai_integration.py` | 282 |
| `ai_hub/models.py`（+4 表） | +120 |
| `verix/main.py`（接线） | +260 |
| `identity/permissions.py`（+6 权限） | +30 |

约 2 290 行（含测试与迁移）。

**新增表（4）**：`ai_scene_bindings`、`ai_business_candidates`、`ai_business_links`、`ai_business_feedback`。
必要性：绑定需唯一生效记录与 revision；候选需独立于业务库存在并可审计；
采用需建立业务对象↔Run 的可反查关系；反馈是 Batch 05 数据集来源。
**未新增**：Scene 表（代码注册）、第二事件表、第二状态机。

---

## 15. 现有基础设施复用

`ai_runs`/`ai_run_events`/`TaskRun`/`Celery`/`RBAC`/`Projects`/`Audit`/
`CapabilityService`/`AssetService`/`ResourceService`/Provider/SSE/业务编号触发器。

---

## 16. 测试命令、断言及实际结果

```bash
cd apps/backend
ruff check .                 # All checks passed
ruff format --check .        # 127 files already formatted
python -m pytest -q          # 81 passed（+13 集成单测）
uv run pyright               # 0 errors
uv run lint-imports          # 13 contracts kept
alembic upgrade head         # 空库 verix_b4 PASS
alembic check                # 空库与现有库：无漂移
pip-audit                    # No known vulnerabilities
```

| 验收集 | 断言 | 结果 |
|---|---|---|
| Batch 04 E2E（场景/绑定/替换/采用/幂等/溯源） | 21 | PASS |
| Batch 04 安全与业务阻塞 | 16 | PASS |
| **Batch 04 合计** | **37** | **37 PASS** |

---

## 17. Batch 02 / Batch 03 回归

| 批次 | 断言 | 结果 |
|---|---|---|
| Batch 02 主验收 | 23 | PASS |
| Batch 02 补充 | 6 | PASS |
| Batch 02 取消/SSE | 15 | PASS |
| Batch 02 完整性 | 12 | PASS |
| Batch 02 模型专项 | 10 | PASS |
| Batch 02 安全专项 | 16 | PASS |
| **Batch 02 合计** | **82** | **全部 PASS，无回归** |
| Batch 03 E2E-01 | 14 | PASS |
| Batch 03 E2E-02/03/04/06 | 17 | PASS |
| Batch 03 E2E-05 | 12 | PASS |
| **Batch 03 合计** | **43** | **全部 PASS，无回归** |

---

## 18. 未完成事项及真实阻塞

| 项 | 状态 | 阻塞条件 |
|---|---|---|
| BIZ-01 真实业务闭环 | **BLOCKED** | 无 testcase 领域服务与数据表 |
| BIZ-02 真实业务闭环 | **BLOCKED** | 无接口测试执行服务；不得由模型模拟响应 |
| 业务 Context Provider（生产） | **BLOCKED** | 依赖业务模块 |
| 业务 Output Saver（生产） | **BLOCKED** | 依赖业务模块 |
| R2/R3 业务工具 | **BLOCKED** | 审批机制未实现，按策略默认拒绝 |
| 前端 | **DEFERRED** | Batch 02-F |
| 完整 RAG / 评测平台 | **DEFERRED** | Batch 05 |

**最小解阻塞条件**（供用户决策）：实现 testcase 领域服务（创建草稿/查询）与其
`BusinessOutputSaver`，即可打开 BIZ-01 真实闭环。

---

## 19. Git 工作区状态

- 分支 `dev`，HEAD `b1e9dff`，**本批未提交**
- 修改：`models.py`、`main.py`、`permissions.py`、`migrations/env.py`、`tests/test_api.py`、`tests/test_ai_hub.py`
- 新增：`scenes.py`、`scene_catalog.py`、`integration.py`、`integration_api.py`、
  `business_adapters.py`、`integration_fixture.py`、`0016_ai_business_integration.py`、
  `tests/test_ai_integration.py`、`docs/ai-hub/batch-04/`
- 未跟踪：`poc/`（实验与证据）
- **未提交、未推送、未部署**

---

## 20. Gate 04 结论

**Gate 04：BLOCKED**

| Gate 条件 | 结果 |
|---|---|
| Scene、Binding、Capability 契约真实有效 | **PASS** |
| 通过统一 Integration Service 执行真实 AI 能力 | **PASS**（真实模型） |
| 业务模块不依赖具体模型或 Agent | **PASS**（Scene 不含模型信息） |
| 业务上下文与权限隔离有效 | **PASS**（无提供者即拒绝；跨项目 403） |
| 业务产出经过真实校验 | **PASS**（Scene 契约 + 映射） |
| 业务保存由对应领域服务负责 | **PASS（机制）** / **BLOCKED（实现）** |
| 至少一条真实业务端到端采用路径通过 | **BLOCKED**（测试夹具不计入） |
| 另一首批业务场景如实报告 | **BLOCKED**（已如实说明） |
| Batch 02、Batch 03 无核心回归 | **PASS**（82 / 43） |
| 无影响核心安全与业务一致性的缺陷 | **PASS** |

按 Gate 04 规则：**集成基础设施与契约验证 PASS，但真实业务闭环未达成，故 Gate 04 整体 BLOCKED**，
等待用户决定是否调整阶段准入（例如先行实现 testcase 最小业务模块）。

未自行降低 Gate，未以 Fixture 冒充正式业务闭环。

---

## 21. Batch 05 最小建议

1. **前置**：实现最小 testcase 业务模块（草稿创建/查询 + 领域校验）与其 Saver，
   打开 BIZ-01 真实闭环；接口测试若有沙箱环境再开 BIZ-02。
2. **评测基础**：基于 `ai_business_feedback` + `ai_runs` 建最小 Dataset/规则评测与发布门禁，
   复用 Agno 原生 Eval，不引入 Langfuse/DeepEval。
3. **观测**：复用 Run/Event 关联 Trace，补齐 Token/耗时指标聚合。
4. **收口**：Batch 02/03/04 全量回归 + 端到端三闭环证据 + 精简审查。