# 真实业务接入指南（BIZ-01 / BIZ-02）

> 面向后续实现需求管理、测试用例、接口测试模块的团队。
> 目标：让真实业务闭环从未完成变为 PASS，且不修改 AI Hub 核心代码。

---

## 1. 当前阻塞事实

| 业务能力 | 现状 |
|---|---|
| 需求管理 | 无模块、无表、无领域服务 |
| 测试用例管理 | 无模块、无表、无领域服务 |
| 接口测试执行 | 无模块、无表、无运行服务 |
| 审批机制 | 无 |

因此 `testcase.generate` 与 `api.test.execute` 的**真实采用路径为 BLOCKED**，
AI Hub 侧不接受"用测试夹具冒充业务保存"。

---

## 2. Scene Registry 契约

Scene 在 `apps/backend/src/verix/modules/ai_hub/scene_catalog.py` 中**代码声明**（不建动态插件平台）：

```python
from .scenes import AdoptionMode, OutputMapping, RiskLevel, SceneDefinition, SceneMode, register

register(SceneDefinition(
    key="testcase.generate",              # 稳定 Key，永不复用
    module="testcase",
    name="测试用例智能生成",
    description="...",
    contract_version="1.0.0",             # 契约变更必须递增
    input_schema={...},                   # JSON Schema 子集
    output_schema={...},
    mode=SceneMode.ASYNC,
    context_requirements=("requirement", "project"),
    permissions=("testcase:write",),
    risk=RiskLevel.R1,
    adoption=AdoptionMode.PREVIEW_APPLY,
    output_mapping=OutputMapping(items_path="test_cases", field_map={...}, required_fields=(...)),
    execution_type="agent",
    business_object_type="testcase",
))
```

要点：

- Scene **不是 AI 资产**，不携带模型/凭据信息，因此不能成为绕过治理的入口；
- `contract_version` 变更后，旧绑定需重新校验（`ai_scene_bindings.scene_version` 会记录）；
- `risk=R3` 一律拒绝执行；`R2` 需审批机制（当前未实现，故 R2 业务工具注册即拒绝）。

---

## 3. Capability Binding 规则

绑定校验（不满足即 **422**）：

1. Scene `input_schema` ⊆ Capability `input_schema`（类型/必填/数组项递归兼容）；
2. Scene `output_schema` ⊆ Capability `output_schema`（额外字段允许）；
3. `execution_type` 一致；
4. Capability 必须**已发布**且启用。

`check_effective` 在执行时再校验：绑定存在 → Capability 启用 → 版本有效；任一不满足即拒绝，
**不静默切换到其他能力**。历史 Run 锁定 `capability_version`，绑定变更不影响。

---

## 4. 接入五步

### 第一步：实现业务领域服务

以测试用例为例，最少需要：

```python
class TestcaseService:
    async def create_draft(self, db, project_id, actor_id, payload: dict) -> UUID: ...
    async def get(self, db, project_id, testcase_id: UUID) -> Testcase: ...
    async def validate(self, payload: dict) -> list[str]: ...   # 业务规则校验
```

要求：

- 必须做项目归属与字段级授权检查（不得信任调用方传入的 actor/project）；
- 必须有自己的 Schema 与业务规则校验（AI 输出不能绕过）；
- 必须返回真实业务对象 ID。

### 第二步：实现 `BusinessOutputSaver`

```python
# apps/backend/src/verix/modules/testcase/integration.py
from verix.modules.ai_hub.business_adapters import BusinessOutputSaver, register
from verix.modules.ai_hub.integration import ContextData, DomainContextProvider, register_context_provider


class TestcaseSaver(BusinessOutputSaver):
    scene_key = "testcase.generate"
    module = "testcase"
    is_test_fixture = False          # 生产实现必须为 False

    async def save(self, *, sessions, project_id, actor_id, items, business_ref):
        created: list[str] = []
        async with sessions.begin() as db:
            service = TestcaseService()
            for item in items:
                tc_id = await service.create_draft(db, project_id, actor_id, item)
                created.append(str(tc_id))
        return created


class RequirementContext(DomainContextProvider):
    scene_key = "testcase.generate"

    async def load(self, *, project_id, actor_id, request):
        requirement_id = request.get("requirement_id")
        async with ... as db:
            requirement = await RequirementService().get_authorized(db, project_id, actor_id, requirement_id)
        return ContextData(
            values={"requirement_text": requirement.text, "project_constraints": requirement.constraints},
            sources={"requirement_text": f"requirement:{requirement.id}@{requirement.version}"},
        )


def install() -> None:
    register(TestcaseSaver())
    register_context_provider(RequirementContext())
```

在模块 `__init__.py` 中调用 `install()`（与 `register_native_tools()` 同层）。

### 第三步：绑定与验证

```bash
POST /api/v1/ai/integration/bindings
{ "project_id": "...", "scene_key": "testcase.generate", "capability_id": "<published>" }
```

要求 Capability 的 `input_schema` / `output_schema` 覆盖 Scene 契约：

- 输入：`requirement_id` / `requirement_text` / `test_types` / `project_constraints`
- 输出：`test_cases[]`（title/steps/expected/priority）+ `risks[]`

不兼容会返回 **422**（保守规则，不做隐式转换）。

### 第四步：跑真实闭环

```
POST /ai/integration/scenes/testcase.generate/execute   → run_id + candidate_id
GET  /ai/integration/candidates/{id}                    → 预览 items
POST /ai/integration/candidates/{id}/adopt              → 调用你的 Saver
GET  /ai/integration/trace?object_type=testcase&object_id=...  → 反查 Run/版本/反馈
```

`/adapters` 中应出现：

```json
{ "testcase.generate": { "module": "testcase", "test_fixture": false } }
```

---

## 5. Output Mapping 与 Result Adoption

映射是**声明式**的（禁止模型生成代码）：

| 配置 | 含义 |
|---|---|
| `items_path` | 从输出 JSON 抽取候选数组的路径（`""` 表示根） |
| `field_map` | 业务字段 → 输出字段的映射 |
| `required_fields` | 缺失即丢弃该条目（不静默补默认值） |

采用流程：

```
候选(pending) --adopt(indexes)--> 业务 Saver --> ai_business_links --> applied/partially_applied
候选(pending) --reject--------> rejected
```

约束：

- 采用前重新校验 Run 仍 `succeeded`、Capability 版本仍存在；
- 幂等：重复 adopt 返回同一 `adopted_refs`；
- 业务保存失败不回写 Run 状态（状态三元分离）；
- 业务模块未注册 Saver → **409 `业务模块未就绪`**（不得当作成功）。

---

## 6. Feedback 与溯源

- `POST /ai/integration/feedback`：`verdict(valid|invalid)` + `adoption(accepted|partial|rejected)` + reason；
- 反馈**不等于**专业质量通过，进入评测数据集前需授权/脱敏/人工确认；
- `GET /ai/integration/trace`：按业务对象反查候选、Run、Scene、Capability 版本、采用结果、反馈数。

---

## 7. BIZ-02（接口测试）额外要求

1. 必须复用真实接口执行服务，**禁止模型模拟 HTTP 响应**；
2. 执行环境需授权白名单（禁止生产环境未授权访问）；
3. 必须做 SSRF 复检与副作用控制（写操作默认拒绝）；
4. AI 分析（`analysis`）与确定性断言（`assertions`）分别记录，不得混为一体。

---

## 8. 接入后的质量闭环（可选但推荐）

1. 为业务 Capability 建评测数据集（真实失败样本 + 参考输出）；
2. 配置 `rule` + `llm_judge` 评测器；
3. 配 `PUT /ai/eval/quality-policies` 启用门禁；
4. 失败样本通过 `POST /ai/builder/workspaces/{id}/evidence` 带入 Builder 优化；
5. 回归评测通过后方可发布。

---

## 9. 接入检查清单

- [ ] 业务领域服务具备项目/字段级授权
- [ ] Saver 的 `is_test_fixture = False`
- [ ] Context Provider 不读取其他项目数据
- [ ] 业务 Schema 与 Scene 契约兼容（绑定返回 201）
- [ ] 采用幂等（重复 adopt 不重复创建）
- [ ] 业务对象可反查 Run（trace 返回记录）
- [ ] 无凭据进入上下文或日志
- [ ] 拒绝路径有明确错误码（403/409/422）

---

## 10. 验收标准

接入完成后应能给出：

| 证据 | 要求 |
|---|---|
| 真实需求对象 | 从需求模块读取，非硬编码 |
| 真实候选 | `candidate.items` 来自真实模型输出 |
| 真实采用 | 业务表出现新行，ID 与 `adopted_refs` 一致 |
| 幂等 | 重复采用不新增行 |
| 溯源 | 业务对象 → Run → Capability 版本 → 反馈 |
| 权限 | 跨项目 403，撤权即时生效 |

满足后即可将 Gate 04-Business 从 BLOCKED 更新为 PASS，并在 `docs/ai-hub/` 增加对应证据文档。