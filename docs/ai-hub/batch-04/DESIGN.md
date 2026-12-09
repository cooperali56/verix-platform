# Batch 04 — 业务集成设计与契约

> 状态：已实施 | 日期：2026-12-09

## 1. 架构

```
业务模块（尚未实现）
   │  声明 Scene + 注册 ContextProvider / OutputSaver / BusinessTool
   ▼
Integration Service（integration.py）
   ├─ Scene Registry（代码受控注册，scenes.py + scene_catalog.py）
   ├─ Binding Service（项目级 Scene→Capability 正式版本）
   ├─ Domain Context Provider（授权业务数据）
   ├─ Business Tool Adapter（R0/R1，R2/R3 默认拒绝）
   ├─ Output Mapping（声明式，无代码生成）
   └─ Result Adoption / Feedback / Trace
   ▼
Batch 02 Runtime（Provider + ai_runs + ai_run_events + TaskRun）
```

**不新增**：独立微服务、第二套 Run 状态机、事件协议、消息队列、认证。

## 2. Scene 定义（非 AI 资产）

| 字段 | 说明 |
|---|---|
| `key` | 稳定 Scene Key，如 `testcase.generate` |
| `module` | 所属业务模块 |
| `contract_version` | 契约版本 |
| `input_schema` / `output_schema` | JSON Schema 子集 |
| `mode` | sync / async / stream |
| `execution_type` | 期望执行类型（agent/tool/workflow/direct_llm） |
| `context_requirements` | 业务上下文要求 |
| `permissions` | 业务侧权限要求 |
| `risk` | R0–R3 |
| `adoption` | suggest / preview_apply / auto_draft / auto_execute |
| `output_mapping` | 声明式字段映射（items_path + field_map + required_fields） |

**注册方式**：`scene_catalog.py` 中代码声明，模块导入即注册；不接受运行时任意注册。
Scene 不携带任何模型、Agent 或凭据信息，因此不能成为绕过治理的入口。

内置场景：

| Scene | 模块 | 风险 | 采用模式 | 状态 |
|---|---|---|---|---|
| `testcase.generate` | testcase | R1 | preview_apply | 契约就绪；业务闭环 **BLOCKED** |
| `api.test.execute` | apitest | R1 | suggest | 契约就绪；业务闭环 **BLOCKED** |
| `test.integration.echo` | ai_hub_test_fixture | R1 | preview_apply | **测试夹具**（非生产） |

## 3. 契约兼容性（保守规则）

`schema_compatible(required, provided)`：

1. `type` 集合必须一致；
2. `required` 中的对象属性必须全部存在且递归兼容；
3. 数组 `items` 必须递归兼容；
4. Scene 声明的必填字段在 Capability 中也必须必填；
5. 额外字段允许（向后兼容）；
6. 任何无法证明兼容的情况一律拒绝（不做隐式转换）。

绑定校验同时检查 `execution_type`。

## 4. 绑定

- 表 `ai_scene_bindings`：`unique(project_id, scene_key)`，一条生效绑定 + `binding_revision` 递增。
- 绑定只接受**已发布**的 Capability 版本；历史版本由 Run 锁定，绑定变更不影响已有 Run。
- 执行时 `check_effective` 重新校验：绑定存在 → Capability 仍启用 → 版本仍有效；
  任一不满足即拒绝，**不静默切换到其他能力**。

## 5. 执行链路

```
POST /scenes/{key}/execute
  → RBAC(ai:scene:execute) + 项目归属
  → 幂等检查（Idempotency-Key）
  → 绑定校验 + Capability 启用/版本校验
  → DomainContextProvider 加载授权业务数据（无提供者则拒绝）
  → 创建 ai_runs（锁定 capability_version）
  → Provider 真实执行（Agno）
  → Scene 输出契约校验（validate_payload）
  → 声明式映射生成候选（AiBusinessCandidate）
  → 事件 run.completed / run.failed（含 contract_ok）
```

## 6. 输出映射与采用

| 阶段 | 职责 |
|---|---|
| Structured Output | Provider 按 Capability `output_schema` 强制结构化 |
| Scene 校验 | `validate_payload` 校验真实数据（不是 schema 对比） |
| 映射 | `extract_items` 按 `items_path` + `field_map` 生成候选项，缺必填即丢弃 |
| Business Candidate | `ai_business_candidates`（pending/partial/applied/rejected） |
| Adoption | 调用业务 `BusinessOutputSaver` → `ai_business_links` 记录真实对象 |
| Business Adoption | 由业务领域服务完成保存与校验 |

- **幂等**：候选 `(actor_id, idempotency_key)` 唯一；重复采用返回同一业务对象。
- **重新校验**：采用前校验 Run 仍成功、Capability 版本仍存在。
- **状态分离**：业务保存失败不回写 Run 状态；Run 成功不自动等于业务采用成功。

## 7. 风险与工具

| 等级 | 策略 |
|---|---|
| R0 | 授权只读，允许注册 |
| R1 | 低风险受控写入/草稿，允许注册 |
| R2 | 需审批；**审批机制未就绪 → 注册即拒绝** |
| R3 | 默认拒绝 |

Business Tool 必须调用业务领域服务、继承 Principal、参数校验、审计，
不得绕过 MCP 注册 / SSRF / 脚本执行限制。

## 8. 数据模型（新增 4 表）

| 表 | 编号 | 作用 |
|---|---|---|
| `ai_scene_bindings` | — | Scene→Capability 生效绑定 |
| `ai_business_candidates` | BCN | 业务候选结果（含 payload/items/adopted_refs） |
| `ai_business_links` | — | 采用后业务对象引用（按对象反查） |
| `ai_business_feedback` | BFB | 业务反馈（verdict/adoption/reason） |

**测试夹具表**：`ai_fixture.objects`（独立 schema，非生产迁移，测试脚本自建）。

## 9. 事实来源

| 对象 | 来源 |
|---|---|
| Scene | 代码注册表（无表） |
| Binding | `ai_scene_bindings` |
| Run / 输出 / 用量 | `ai_runs`（Batch 02） |
| 事件 | `ai_run_events`（同一协议） |
| 候选/采用 | `ai_business_candidates` + `ai_business_links` |
| 反馈 | `ai_business_feedback` |
| 业务对象 | **业务模块自己的库**（AI Hub 不写业务库） |