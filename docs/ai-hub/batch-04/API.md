# 业务集成 API 契约（Batch 04）

> 面向业务模块与前端（Batch 02-F）。前缀 `/api/v1/ai/integration`。
> 鉴权：Bearer token；所有接口需 `project_id` 并校验项目归属。
> **场景调用不暴露模型、Agent 或 Provider**。

## 1. 权限

| 权限 | 用途 | 默认 |
|---|---|---|
| `ai:scene:read` | 查询 Scene、可绑定 Capability、绑定、适配器 | 超管 |
| `ai:scene:bind` | 配置/更新绑定 | 超管 |
| `ai:scene:execute` | 通过 Scene 执行 | 超管 |
| `ai:candidate:read` | 查询候选与传统溯源 | 超管 |
| `ai:candidate:adopt` | 采用/拒绝候选 | 超管 |
| `ai:feedback:write` | 提交业务反馈 | 超管 |

## 2. Scene

### 2.1 目录 `GET /scenes` → 200

```json
[{
  "scene_key": "testcase.generate",
  "module": "testcase",
  "name": "测试用例智能生成",
  "description": "...",
  "contract_version": "1.0.0",
  "input_schema": { "type": "object", "properties": { ... } },
  "output_schema": { "type": "object", "properties": { ... } },
  "mode": "async",
  "execution_type": "agent",
  "context_requirements": ["requirement", "project"],
  "permissions": ["testcase:write"],
  "risk": "R1",
  "adoption": "preview_apply",
  "business_object_type": "testcase",
  "notes": "..."
}]
```

### 2.2 可绑定 Capability `GET /scenes/{scene_key}/capabilities?project_id=` → 200

```json
[{
  "capability_id": "uuid",
  "name": "case-generate",
  "execution_type": "agent",
  "capability_version": 2,
  "reason": "compatible"
}]
```

仅返回**已发布、启用且契约兼容**的 Capability。

## 3. 绑定

### 3.1 创建/更新 `POST /bindings` → 201

```json
{ "project_id": "uuid", "scene_key": "testcase.generate", "capability_id": "uuid" }
```

响应：

```json
{
  "binding_id": "uuid",
  "project_id": "uuid",
  "scene_key": "testcase.generate",
  "scene_version": "1.0.0",
  "capability_id": "uuid",
  "capability_version": 2,
  "status": "active",
  "revision": 2,
  "updated_at": "..."
}
```

- 契约不兼容 → **422**；Capability 未发布 → 422。
- 重复绑定同一 Scene 会递增 `revision`（不创建重复记录）。
- 历史 Run 不受绑定变更影响。

### 3.2 查询当前绑定 `GET /bindings/{scene_key}?project_id=` → 200 / 404

## 4. 执行

### `POST /scenes/{scene_key}/execute` → 202

Header（可选）：`Idempotency-Key: <uuid>`

```json
{
  "project_id": "uuid",
  "scene_key": "testcase.generate",
  "input": { "requirement_text": "登录功能..." },
  "business_ref": { "object_type": "requirement", "object_id": "REQ-001" }
}
```

响应：

```json
{
  "run_id": "uuid",
  "business_number": "AIR-000123",
  "candidate_id": "uuid",
  "candidate_number": "BCN-000001",
  "candidate_status": "pending",
  "output": { "test_cases": [ ... ] }
}
```

- 未绑定 → 422；Capability 停用/版本失效 → 422；无权限 → 403。
- 同 `Idempotency-Key` 重复提交返回同一候选，不重复执行。
- Run 通过 Batch 02 接口查询：`GET /api/v1/ai/runs/{run_id}`；事件：`GET /api/v1/ai/runs/{run_id}/events`。

## 5. 候选结果

### 5.1 查询 `GET /candidates/{candidate_id}?project_id=` → 200

```json
{
  "candidate_id": "uuid",
  "business_number": "BCN-000001",
  "scene_key": "testcase.generate",
  "scene_version": "1.0.0",
  "binding_revision": 1,
  "run_id": "uuid",
  "capability_id": "uuid",
  "capability_version": 2,
  "business_ref": { "object_type": "requirement", "object_id": "REQ-001" },
  "payload": { },
  "items": [ { "title": "...", "steps": ["..."], "expected": "..." } ],
  "item_count": 3,
  "status": "pending | partially_applied | applied | rejected",
  "adopted_refs": [],
  "created_at": "...",
  "decided_at": null
}
```

### 5.2 采用 `POST /candidates/{id}/adopt` → 200

```json
{ "project_id": "uuid", "indexes": [0, 2] }
```

`indexes` 为空表示全部采用。

```json
{
  "candidate_id": "uuid",
  "status": "partially_applied",
  "adopted_refs": [{ "object_type": "testcase", "object_id": "TC-001" }],
  "skipped_indexes": []
}
```

| 状态 | 含义 |
|---|---|
| 200 | 业务领域服务完成保存 |
| 409 | **业务模块未就绪**（无生产保存适配器）——不得视为成功 |
| 422 | Run 未成功 / 版本失效 / 非法索引 |

幂等：重复采用返回同一 `adopted_refs`，不重复创建业务数据。

### 5.3 拒绝 `POST /candidates/{id}/reject` → 200

```json
{ "project_id": "uuid", "reason": "不符合评审标准" }
```

已采用候选不能拒绝（422）。

## 6. 反馈

`POST /feedback` → 201

```json
{
  "project_id": "uuid",
  "scene_key": "testcase.generate",
  "run_id": "uuid",
  "candidate_id": "uuid",
  "verdict": "valid | invalid",
  "adoption": "accepted | partial | rejected",
  "reason": "部分步骤缺失",
  "edited_summary": "用户补充 2 条步骤"
}
```

响应含 `feedback_id`、`business_number`（BFB-）。

> 反馈**不等于**专业质量通过；进入评测数据集前需授权、脱敏与校验（Batch 05）。

## 7. 溯源

`GET /trace?project_id=&object_type=&object_id=` → 200

```json
[{
  "business_object": { "type": "testcase", "id": "TC-001" },
  "candidate_id": "uuid",
  "candidate_number": "BCN-000001",
  "candidate_status": "applied",
  "scene_key": "testcase.generate",
  "scene_version": "1.0.0",
  "capability_id": "uuid",
  "capability_version": 2,
  "run_id": "uuid",
  "run_status": "succeeded",
  "input": { },
  "output": { },
  "adopted_refs": [ ... ],
  "feedback_count": 1
}]
```

## 8. 适配器就绪度

`GET /adapters` → 200

```json
{
  "savers": {
    "test.integration.echo": {
      "scene_key": "test.integration.echo",
      "module": "ai_hub_test_fixture",
      "test_fixture": true
    }
  }
}
```

生产场景（`testcase.generate`、`api.test.execute`）**不会出现**在这里，表示业务模块未就绪。

## 9. 错误码

| 状态 | 场景 |
|---|---|
| 401 | 无 token |
| 403 | 无权限、跨项目 |
| 404 | 绑定/候选不存在 |
| 409 | 业务模块未就绪（采用） |
| 422 | 契约不兼容、Capability 停用/失效、Scene 未注册、参数非法 |

## 10. 业务模块接入清单（供 Batch 04 后续 / 业务团队）

1. 在 `scene_catalog.py` 声明 Scene（或提供注册入口）。
2. 实现 `DomainContextProvider` 并在模块导入时 `register_context_provider`。
3. 实现 `BusinessOutputSaver`（调用业务领域服务）并 `register`。
4. （可选）实现 R0/R1 `BusinessTool` 并 `register_business_tool`。
5. 配置绑定：`POST /bindings`。
6. 调用 `POST /scenes/{key}/execute` → 采用 → 反馈。

## 11. 前端接入要点

- 业务按钮 → `POST /scenes/{key}/execute`（带 Idempotency-Key）。
- 进度 → 复用 `GET /ai/runs/{id}/events`（SSE，需 fetch + ReadableStream）。
- 预览 → `GET /candidates/{id}` 渲染 `items`。
- 部分采用 → `POST /candidates/{id}/adopt`，`indexes` 指定条目。
- 失败/冲突 → 409 表示业务模块未就绪（不要显示"成功"）；422 表示契约或资源问题。
- 结果页 → `GET /trace` 展示 Run、Capability 版本与反馈。