# 08 · 测试与质量门禁

测试聚焦核心业务路径、失败路径、权限边界与数据一致性，不唯覆盖率数字论。新功能附对应测试，Bug 附回归用例；真实依赖的关键后端路径禁止用全 Mock 替代。

## 工具矩阵

| 层级 | 工具 / 范围 |
|---|---|
| 后端静态与边界 | Ruff（check / format）、Pyright strict、Import Linter |
| 后端单元与集成 | Pytest、pytest-asyncio、pytest-cov；真实 PostgreSQL / Redis / RabbitMQ 集成测试 |
| 前端静态与类型 | ESLint、Prettier check、`tsc --noEmit`、组件/Token 检查（固化期启用） |
| 前端单测 | Vitest、React Testing Library |
| 契约与迁移 | Alembic 空库迁移与漂移检查（`make backend-migration-check`）、OpenAPI 类型漂移（`make api-check`） |
| E2E 与无障碍 | Playwright（核心业务流）+ axe-core 关键无障碍检查 |
| 视觉回归 | Playwright 截图对比（`make visual`，仅固化期对稳定核心页启用） |
| 安全扫描 | Gitleaks、pip-audit、pnpm audit、镜像扫描（`make security`） |

## 分层执行节奏

把门禁拆分为**日常快门禁**与**合入/发版重门禁**，避免每次小改都背负全量回归成本：

### 1. 日常快门禁（L1 / L2 必跑，通常秒级至 1 分钟）

- **改动后端**：运行受影响的 `ruff` / `pyright` / `lint-imports` 与对应 `pytest`；涉及数据表补 `make backend-migration-check`，涉及接口契约补 `make api-generate` + `make api-check`。
- **改动前端**：运行 `pnpm --filter @verix/frontend typecheck`、`lint`（或 `check`）与受影响的 Vitest 单测；涉及后端接口校验 `make api-check`。

### 2. 合入主干 / 发版重门禁（L3、阶段收口或发版前）

- 统一命令：`make check`（全量静态与边界）、`make test`（全量单测）、`make build`（生产构建）、`make ci`（隔离 Compose 全量门禁，`make verify` 同入口）。
- 按需运行核心链路 `make test-e2e` 与 `make security`；视觉基线稳定的模块运行 `make visual`。

## 视觉基线与探索期豁免

- **探索 / UI 大改版期间**：允许暂不维护像素级视觉基线与全量三浏览器回归，优先保证编译、类型检查和核心业务流可用。
- **固化期与正式基线**：视觉差异必须由维护者人工确认后才更新基线，禁止用盲目更新基线掩盖缺陷。人工验收要点参考 [UI/UX 交付清单](../design/UI-DELIVERY-CHECKLIST.md)。

## 诚实披露与存量告警治理

- 禁止删除测试、弱化断言、静默跳过或虚构通过结果；受环境限制未运行的检查，必须明确标注 `NOT RUN` 及原因。
- 外部依赖或基础镜像中已知且短期无法修复的存量 CVE，应通过带原因与到期日的豁免配置隔离，确保日常门禁**平时全绿、新增即阻断**，避免长期挂红造成警报疲劳。
