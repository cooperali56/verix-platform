# 08 · 测试与质量门禁

平台自身测试与未来平台运行的测试资产分开。测试应覆盖功能、失败路径、数据一致性、安全与 UI，而非只追求覆盖率。

| 层级 | 工具 / 要求 |
|---|---|
| 后端静态 | Ruff check / format --check、Pyright strict、Import Linter |
| 后端单元与集成 | Pytest、pytest-asyncio、pytest-cov、pytest-mock；真实 PostgreSQL/Redis/RabbitMQ 集成环境 |
| 前端静态 | ESLint、Prettier check、tsc --noEmit、模块边界 |
| 前端单元/组件 | Vitest、React Testing Library、MSW、coverage |
| E2E | Playwright；登录、授权拒绝、工作台主题、任务状态流转、退出 |
| 组件 / 视觉 | Storybook、Playwright screenshots，双主题，确定性字体、浏览器和视口 |
| 无障碍 | axe-core 自动检查 + 键盘/焦点人工验证 |
| 安全 | Gitleaks、pip-audit、pnpm audit 或等价依赖扫描 |
| 数据/API | Alembic 空库迁移与漂移检查、OpenAPI 类型再生差异 |

核心后端模块 80% 初始覆盖率目标（非最终门槛）；前端覆盖率待基线确认。新功能附测试，Bug 附回归用例。真实服务集成测试禁止用 Mock 代替全部关键路径。并行测试和 Testcontainers 等按需使用。

## 门禁
本地 pre-commit 快速检查，CI 为最终执行标准。分支保护、必需检查与人工批准配置在实际仓库中验证。CI 中安装锁定依赖、启动测试基础设施、检查、测试、构建；保存测试报告、截图及失败日志（脱敏）。禁止删除测试、弱化断言、静默跳过、擅自更新视觉基线或虚构测试结果。

统一命令包括 `make check`（静态与边界）、`make test`（功能）、`make build`（产物）和 `make ci`（综合门禁，`make verify` 为同一入口）。目标的实现状态见[实施计划](../progress/10-IMPLEMENTATION-PLAN.md#统一命令)。验证时记录实际执行的检查及退出状态。

GitHub 分支保护待配置的必需检查为 `VERIX CI / Quality gates`。视觉候选与 CI 运行结果记录在 [P04-07 验证记录](../progress/p04-07.md)。


## UI 与公共组件

`make check` 在生产源码中限制共享组件目录外直接导入 Radix 与 cmdk。`make test` 核对常见直接颜色及调色板类、组件目录和实际 Lint 配置，并包含正反用例。动态生成的样式及语义色的对比度按页面审核。

`make test-storybook` 单独验证孤立样例，也由 `make ci` 执行。核对双主题、键盘焦点、字段标签与校验反馈、异常状态和窄屏布局。正式应用视觉检查沿用已验收快照。人工检查范围见 [UI/UX 开发与验收清单](../design/UI-DELIVERY-CHECKLIST.md)。
