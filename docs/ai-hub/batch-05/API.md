# 评测与观测 API 契约（Batch 05）

> 前缀 `/api/v1/ai/eval`。鉴权：Bearer；所有接口需 `project_id` 并做项目归属校验。

## 1. 权限

| 权限 | 用途 |
|---|---|
| `ai:eval:read` | 读数据集/样本/实验/结果/统计 |
| `ai:eval:write` | 建数据集、版本、样本、评测器 |
| `ai:eval:run` | 创建/取消实验 |
| `ai:quality:read` | 读质量策略 |
| `ai:quality:manage` | 建/改质量策略（默认仅超管） |

## 2. 数据集

### `POST /datasets` → 201

```json
{ "project_id": "uuid", "name": "测试设计评测集", "description": "可选" }
```

```json
{ "dataset_id": "uuid", "business_number": "DS-000001", "version_id": "uuid",
  "version": 1, "stage": "draft", "name": "...", "project_id": "uuid",
  "created_at": "...", "updated_at": "..." }
```

### `GET /datasets?project_id=` → 200 / `GET /datasets/{id}?project_id=` → 200

详情含 `versions[]`（version_id / version / stage / sample_count）。

### `POST /datasets/{id}/versions` → 201

```json
{ "project_id": "uuid", "notes": "新增边界样本" }
```

### `POST /dataset-versions/{version_id}/publish?project_id=` → 200

发布后版本**不可修改**；空版本拒绝（422）。

### `POST /dataset-versions/{version_id}/samples` → 201

```json
{ "project_id": "uuid",
  "samples": [{
    "name": "正向-登录成功",
    "input": { "requirement": "..." },
    "reference_output": { "title": "登录成功" },
    "expected": {},
    "category": "positive",
    "tags": ["login"],
    "source": "manual",
    "review_status": "approved"
  }] }
```

单次最多 200 条。

### `GET /dataset-versions/{version_id}/samples?project_id=&limit=50&offset=0` → 200

```json
{ "total": 4, "limit": 50, "offset": 0, "items": [ ... ] }
```

### `GET /datasets/{id}/suggest-samples?project_id=&capability_id=` → 200

从历史成功 Run 生成待审核样本：`reference_output=null`、`review_status=pending_review`
（**实际输出不作为正确答案**）。

## 3. 评测器

### `POST /evaluators` → 201

```json
{ "project_id": "uuid", "name": "rule-v1", "type": "rule",
  "config": { "rules": [
    { "type": "required_fields", "fields": ["title", "steps", "expected"] },
    { "type": "min_items", "path": "steps", "min": 1 }
  ] } }
```

各类型 config：

| type | config |
|---|---|
| `schema` | `{ "schema": {JSON Schema} }`（省略则用 Capability 输出契约） |
| `rule` | `{ "rules": [...] }`，规则类型白名单：required_fields / field_enum / field_range / min_items / max_items / regex |
| `reference` | `{ "mode": "coverage|exact|contains" }` |
| `llm_judge` | `{ "criteria": "...", "threshold": 0-10 }` |
| `human` | `{}` |

非法规则（如 `{"type":"python","code":...}`）→ **422**。

### `GET /evaluators?project_id=` → 200

## 4. 实验

### `POST /experiments` → 202

```json
{ "project_id": "uuid", "name": "基线评测",
  "capability_id": "uuid", "dataset_version_id": "uuid",
  "evaluator_ids": ["uuid", "uuid"],
  "repetitions": 1, "concurrency": 1,
  "baseline_experiment_id": null }
```

```json
{ "experiment_id": "uuid", "business_number": "EXP-000001",
  "capability_version": 2, "dataset_version_id": "uuid",
  "status": "queued", "progress": 0, "evaluators": [ { "id": "...", "version": 1, "config_fingerprint": "..." } ] }
```

约束：Capability 必须已发布；数据集版本必须已发布；重复 ≤5；并发 ≤4。

### `GET /experiments?project_id=&limit=20&offset=0` → 200（有界分页）

```json
{ "total": 12, "limit": 20, "offset": 0, "items": [ ... ] }
```

### `GET /experiments/{id}?project_id=` → 200

状态：`queued | running | cancel_requested | succeeded | failed | cancelled | timed_out`

```json
"summary": {
  "total_planned": 4, "executed": 4, "passed": 3, "failed": 1,
  "ai_failed": 0, "evaluator_failed": 0, "not_run": 0,
  "pass_rate": 0.75, "pass_rate_denominator": 4,
  "missing_policy": "未执行样本不计入通过率分母，单独统计 not_run"
}
```

### `GET /experiments/{id}/results?project_id=&limit=50&offset=0` → 200

```json
{ "total": 4, "limit": 50, "offset": 0, "items": [{
  "result_id": "uuid", "sample_id": "uuid", "repetition": 1,
  "run_id": "uuid", "status": "passed|quality_failed|schema_failed|ai_failed|evaluator_failed|cancelled|not_run|pending_human",
  "scores": { "<evaluator_id>": { "type": "rule", "passed": false, "score": 0.0 } },
  "reasons": [ { "evaluator_id": "...", "reason": "缺少必填字段: test_data" } ],
  "output": { }, "duration_ms": 8123,
  "usage": { "input_tokens": 209, "output_tokens": 180, "cost_known": false }
}] }
```

### `POST /experiments/{id}/cancel?project_id=` → 200

排队 → `cancelled`；运行中 → `cancel_requested`；终态幂等。

### `GET /experiments/{candidate_id}/compare/{baseline_id}?project_id=` → 200

```json
{ "pass_rate_delta": 0.25, "regressed_samples": ["uuid"],
  "fixed_samples": [], "newly_failed_samples": [],
  "tokens": { "baseline": {"input": 800, "output": 600},
              "candidate": {"input": 820, "output": 640} },
  "note": "LLM Judge 结果非绝对事实；仅比较同一数据集版本与同一评测器配置" }
```

跨数据集或评测器配置不同 → **422**。

## 5. 质量门禁

### `PUT /quality-policies` → 200

```json
{ "project_id": "uuid", "capability_id": "uuid", "enabled": true,
  "min_pass_rate": 100, "required_evaluators": ["uuid"],
  "max_regression": 0, "require_human": false }
```

返回 `policy_id` / `business_number`（QPL）/ `version`（每次修改递增）。

### `GET /quality-policies?project_id=&capability_id=` → 200 / 404

### `POST /quality-checks` → 200

```json
{ "project_id": "uuid", "capability_id": "uuid", "experiment_id": "uuid" }
```

```json
{ "enforced": true, "passed": false,
  "reason": "pass_rate 75% < 100%",
  "denominator_note": "未执行样本不计入通过率；评测器失败直接阻断" }
```

通过时返回 `details.fingerprint`，发布时校验该指纹。

**发布行为**：
- 未配置策略 → 与 Batch 02 完全一致（向后兼容）；
- 已启用策略 → 无匹配证据 → `422`：
  `质量门禁未通过或评测证据已失效（草稿/依赖/策略变化后需重新评测）`。

## 6. 观测

### `GET /stats?project_id=&window=7d` → 200

```json
{
  "window": "7d", "since": "...",
  "runs": { "total": 42, "by_status": { "succeeded": 40, "failed": 2 },
            "success_rate": 0.9524, "failure_rate": 0.0476 },
  "builder_runs": { "total": 6 },
  "errors": { "model_error": 2 },
  "tokens": { "known_runs": 40, "input": 12000, "output": 8000,
              "unknown_policy": "Token 未知记为 null，不记为 0" },
  "duration_ms_avg": 8210.5,
  "cost": { "confirmed_runs": 0, "cost_known": false,
            "note": "未确认成本返回 unknown，不使用硬编码价格估算" }
}
```

`window` 支持 `1d / 7d / 30d / 90d`。

## 7. Builder 证据关联

### `POST /ai/builder/workspaces/{workspace_id}/evidence` → 201

```json
{ "project_id": "uuid", "experiment_id": "uuid",
  "sample_id": "uuid", "run_id": "uuid",
  "result_status": "quality_failed", "reason": "缺少必填字段: test_data" }
```

证据以 `ai_builder_messages`（role=user, metadata.evidence）持久化，Builder 后续运行可直接使用；
**不修改评测器、不覆盖正式版本、不自动发布**。

## 8. 错误码

| 状态 | 场景 |
|---|---|
| 401 | 无 token |
| 403 | 无权限 / 跨项目 / 撤权 |
| 404 | 数据集/实验/策略不存在 |
| 422 | 版本不可改、未发布、评测器配置非法、跨数据集比较、门禁未通过 |

## 9. 分页与限制

| 资源 | 默认 | 上限 |
|---|---|---|
| 样本列表 | 50 | 100 |
| 实验列表 | 20 | 100 |
| 结果列表 | 50 | 100 |
| 单次写入样本 | — | 200 |
| 实验重复次数 | 1 | 5 |
| 实验并发 | 1 | 4 |
| 单实验评测器 | — | 10 |

## 10. 前端接入要点

1. 数据集编辑页 → 版本 → 发布；已发布版本只读（改则新建版本）。
2. 评测器支持表单化配置 rule 白名单，**不提供任意表达式输入**。
3. 实验页：创建后轮询或复用 Run SSE；显示 `progress`。
4. 结果页：按 `status` 区分「AI 失败 / 契约失败 / 质量失败 / 评测器失败 / 未执行 / 待人工」。
5. 门禁页：展示策略 version、最近一次 quality-check 的 `reason`。
6. 统计页：Token 为空显示「未知」，不显示 0；成本显示「未确认」。
7. 禁止把「AI Run 成功」渲染为「质量通过」或「业务已采用」。