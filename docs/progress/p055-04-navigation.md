# P055-04 · 平台导航治理

实施日期 2026-12-01。维护者确认的导航方案替代早期指令。本批交付侧栏及模块接入规则，人工视觉验收已通过，等待架构审核。

## 实施结果

| 位置 | 现有入口 |
|---|---|
| 业务空间 | 工作台 |
| 平台管理 | 用户管理、角色管理、权限管理、任务管理、系统监控、审计日志、系统设置 |
| 固定底部 | 个人中心 |

权限管理定位至角色页的权限矩阵，系统监控定位至工作台健康面板，两者沿用已有权限。系统维护操作仍从任务管理进入。组件和偏好设置继续通过原 URL、工作台入口及命令面板访问。侧栏用分组、分隔线与独立底部区域呈现，用本地翻译资源提供两种语言。收起时保留图标和可访问名称，键盘可操作，较矮窗口的主菜单可滚动。

已有项目代码、路由和数据属于早期工作区状态。本批保留这些未提交修改和 URL，并移出侧栏。本轮改动集中在导航、测试和工程规则。 [ADR-0008](../adr/0008-navigation-and-project-context.md) · [模块接入清单](../standards/15-NAVIGATION-AND-PROJECT-CONTEXT.md)

## 预览与截图

人工验收使用独立 Docker 环境及端口 18124。验收环境在晋升后退役。新版现由常驻 Foundation 固定入口提供。 [常驻入口](http://127.0.0.1:8080/)

| 证据 | 材料 |
|---|---|
| 同一设置页改造前后，1366×768 | [改造前四组](../../artifacts/p055-04-navigation/before/darwin) · [改造后四组](../../artifacts/p055-04-navigation/after/darwin) |
| 已登录管理员的工作台 | [中文浅色](../../artifacts/p055-04-navigation/live/workbench-zh-CN-light.png) · [中文深色](../../artifacts/p055-04-navigation/live/workbench-zh-CN-dark.png) · [英文浅色](../../artifacts/p055-04-navigation/live/workbench-en-US-light.png) · [英文深色](../../artifacts/p055-04-navigation/live/workbench-en-US-dark.png) |

主菜单改造后，四组设置页按本轮底部对齐后的候选截图提交人工审核。初版候选的差异均位于侧栏。四组候选已根据人工验收更新为正式基线。 [初版候选像素统计](../../artifacts/p055-04-navigation/visual-diff.jsonl)

## 回归结果

在独立 QA Compose 环境运行 `VERIX_CI_PORT=18126 make ci`。覆盖 P055-03 的回归基线及工作区已有专项。

| 检查 | 结果 |
|---|---|
| 静态检查与构建 | Ruff、Pyright、TypeScript、ESLint、Prettier、Vite、Storybook 和 Compose 镜像构建通过 |
| 后端与边界 | 31 项测试和 12 条 Import Linter 契约通过，包含 P055-03 的 29 项测试与 11 条契约 |
| 前端 | 42 项测试通过，包含既有 41 项和新增的业务模块声明验证。临时路由及模块未进入正式注册表 |
| 浏览器 | Chromium、Firefox、WebKit 共 90 项通过，包含 P055-03 的 84 项历史用例。覆盖导航顺序、权限过滤、键盘折叠、片段定位和当前项，以及既有 URL 行为 |
| 实机专项 | 管理员预览实测两种语言和两种主题。430 像素高窗口中滚动主菜单时，个人中心位置固定 |

首轮发现浏览器路由组件覆盖了片段链接的无障碍当前状态，另有旧菜单标签定位和 Firefox 字体加载时序问题。已修正链接状态并更新回归用例，保留布局溢出和重叠断言。 [综合回归](../../artifacts/p055-04-navigation/ci-final.log) · [前端复验](../../artifacts/p055-04-navigation/frontend-test-final.log) · [实机专项](../../artifacts/p055-04-navigation/live.log)

真实依赖、既有认证和业务探针、Alembic 漂移检查、OpenAPI 类型检查及 RabbitMQ、Redis、Worker 故障恢复均通过。隔离回归后已清理 QA 容器与卷。当时两个入口均返回 HTTP 200，Foundation 七个容器 ID 均一致。 [运行状态](../../artifacts/p055-04-navigation/foundation-after.txt) · [QA 清理](../../artifacts/p055-04-navigation/cleanup.log)

## 门禁与待验收

- `make ci` 返回 2。严格安全扫描报告既有 13 个后端 HIGH CVE、53 条包级记录，较 P055-03 零新增、零移除。网关、配置、依赖与密钥扫描均无发现。沿用 [P04-07-R3 风险台账](p04-07-r3.md)。 [安全差异](../../artifacts/p055-04-navigation/security-diff.log)
- 本批综合回归中的 4 项视觉差异发生在人工确认前。确认后已更新 macOS 基线并通过 4 项正式复验。 [视觉报告](../../artifacts/p055-04-navigation/visual-junit.xml)
- 架构审核、macOS 宿主重启、原生 Linux AMD64、远程 CI 和生产部署继续待验收。常驻网关已获授权并晋升。下一批次等待单独授权。

补充布局复验通过。平台管理在侧栏有剩余空间时贴在个人中心上方。430 像素高窗口仍可滚动主菜单，个人中心留在底部。前端静态检查、42 项测试及 4 组视觉候选采集通过。 [浏览器专项](../../artifacts/p055-04-navigation/live-bottom-align.log)

## 人工验收后复验

维护者于 2026-12-01 确认人工视觉验收通过。用最终底部对齐版的四张候选更新 macOS 设置页基线，在隔离预览上执行 `VERIX_E2E_URL=http://127.0.0.1:18124 make visual`，中英文与浅深主题共 4 项全部通过。 [正式复验日志](../../artifacts/p055-04-navigation/visual-approved.log) · [JUnit](../../artifacts/p055-04-navigation/visual-approved-junit.xml)

## 常驻版本晋升

2026-12-01 获授权后，先用 `make backup` 备份常驻 PostgreSQL 与运行配置，再用 `pg_restore --list` 检查转储目录。晋升已验收网关镜像 `0ce5f42e04e8`，旧网关保留 `verix-foundation-gateway:pre-p05504` 回滚标签。由于常驻数据库为 `0008_business_ids`，本批导航晋升保留原后端与数据库版本。早期工作区的 `0009_projects` 未应用。 [备份记录](../../artifacts/p055-04-navigation/promotion/backup.log) · [转储目录](../../artifacts/p055-04-navigation/promotion/backup-toc.txt) · [网关晋升](../../artifacts/p055-04-navigation/promotion/gateway-promotion.log)

- 8080 的页面入口返回 HTTP 200，HTML 与验收镜像输出一致，受保护接口对匿名请求返回 401。工作台与响应式冒烟 17 项、正式视觉 4 项通过。浏览器套件使用测试鉴权夹具，常驻真实账号的登录未纳入本次冒烟。 [HTTP 复核](../../artifacts/p055-04-navigation/promotion/http.txt) · [浏览器冒烟](../../artifacts/p055-04-navigation/promotion/frontend-smoke.log) · [视觉复验](../../artifacts/p055-04-navigation/promotion/visual.log)
- 七个常驻容器均健康，后端就绪探针确认 PostgreSQL、Redis 和 RabbitMQ 可用。升级前后核对迁移版本、账号、角色、关联、权限、系统配置、既有审计、已结束任务及调度配置的摘要，结果一致。 [服务健康](../../artifacts/p055-04-navigation/promotion/foundation-after.txt) · [后端探针](../../artifacts/p055-04-navigation/promotion/backend-health.json)
- 验证完成后，用显式 Compose 项目退役 `verix-p05504-preview`。其容器、3 个专属卷、2 个网络、镜像标签及本地验收凭据已清理。复查常驻卷清单一致，8080 仍可用。 [清理前归属核对](../../artifacts/p055-04-navigation/promotion/cleanup-preflight.txt) · [清理日志](../../artifacts/p055-04-navigation/promotion/cleanup.log) · [常驻卷复核](../../artifacts/p055-04-navigation/promotion/foundation-volumes-final.txt)

[后续批次的环境管理与晋升规范](../foundation-local.md#验收环境与版本晋升)
