# P06-FE-04 · ORBIT V3 Chromatic 设计样板

状态：**独立样板已下线**。以下内容记录原样板的设计和历史验证。正式应用框架和工作台的迁移见 [首批改造记录](first-wave.md)。

## 预览与视觉方向

原样板运行于本机 8080 的 `/orbit-preview` 路径，登录后需具备 `frontend_asset:read` 权限。顶部导航、左侧紧凑导航和悬浮 Dock 可切换五个视图；页面内可切换深浅主题、语言、组件状态及全局命令面板。直接访问视图链接会保留登录后的返回路径。无资产权限时显示拒绝页。工作台、设计台与登录使用更强的空间和品牌表达；用户管理与系统监控继续复用真实生产页面和权限，并以样板作用域 Token 呈现。

设计主张为 **Precision · Intelligence · Motion**：开放标题与精密操作界面并置，荧光绿只承担 VERIX Core 和重点资产角色。冰蓝表达系统连接，暖橙表达操作，电光紫表达规划中的 AI 场景；粉色和钛灰蓝保留给后续质量洞察和平台管理。场景色不替代 success、warning、destructive 等语义状态。轨道、网格、Orb、点阵和服务连接图均由 CSS 与已有 SVG 组件构成；动效限于状态呼吸、悬浮反馈和切换反馈，遵守 `prefers-reduced-motion`。

样板在 `.orbit-preview` 中定义深色 Canvas `#101116`、Surface `#1A1B22`、Elevated `#242630`、Border `#353947`、Text `#F2F3F7`，以及 Acid Lime `#D4FA55`、Electric Violet `#9182FF`、Ice Cyan `#51D9F6`、Solar Orange `#FF926B`、Cyber Pink `#F178B6`、Titanium `#A4B1C8`。浅色主题使用独立的中性面与深色场景前景色以维持可读性。这些仍是候选 Token，未改动全局 `styles.css`。

工作台的资产数量直接来自现有登记清单（样板加入后为 184）；服务状态由既有健康查询提供。AI Studio 与 Copilot 明确标记为规划或未连接。标准数据管理复用 `UsersPage`，监控复用 `SystemMonitoringPage`，登录复用 `LoginPage`，组件预览复用资产中心的 `ComponentDemo`。正式页面的路由、权限、API 与业务行为未迁移。

## 前后对照与截图

下表图片是实际 Chromium 页面截图。**ORBIT 截图使用 E2E 权限、健康状态和空用户列表 fixture**，用于确定性视觉审阅；不能据此推断 8080 后端当时的真实健康状态或用户数。样板在正常登录环境中调用现有真实 API。

| 页面 | 升级前 | ORBIT 样板 |
|---|---|---|
| 工作台 | [P06-FE-03 工作台](../../../artifacts/p06-fe-03/playground/screenshots/overview-1440.png) | [深色 1440](../../../artifacts/p06-fe-04/preview/workbench-dark-1440.png) · [浅色 1440](../../../artifacts/p06-fe-04/preview/workbench-light-1440.png) |
| 前端资产 | [P06-FE-03 设计语言](../../../artifacts/p06-fe-03/playground/screenshots/design-1440.png) | [ORBIT Design Studio](../../../artifacts/p06-fe-04/preview/studio-dark-1440.png) |
| 数据管理 | [旧版用户管理](../../../artifacts/p06-fe-03/widths/users-1440.png) | [用户管理样板](../../../artifacts/p06-fe-04/preview/management-dark-1440.png) |
| 系统监控 | [旧版系统监控](../../../artifacts/p06-fe-03/widths/monitoring-1440.png) | [系统监控样板](../../../artifacts/p06-fe-04/preview/monitoring-dark-1440.png) |
| 登录 | [旧版登录](../../../artifacts/p05-01/login-light-zh-CN.png) | [登录样板](../../../artifacts/p06-fe-04/preview/login-dark-1440.png) |

桌面宽度：[1280](../../../artifacts/p06-fe-04/preview/workbench-dark-1280.png) · [1440](../../../artifacts/p06-fe-04/preview/workbench-dark-1440.png) · [1920](../../../artifacts/p06-fe-04/preview/workbench-dark-1920.png) · [2560](../../../artifacts/p06-fe-04/preview/workbench-dark-2560.png)。响应式：[390](../../../artifacts/p06-fe-04/preview/workbench-dark-390.png) · [768](../../../artifacts/p06-fe-04/preview/workbench-dark-768.png)。截图由 `apps/frontend/e2e/orbit-preview.spec.ts` 在 8080 入口生成。

## 资产与实现范围

新增登记项 `page.orbit-preview` 位于现有资产清单的页面范例分类。样板复用 `Button`、`CommandPalette`、`ComponentDemo`、`VerixMark`、`UsersPage`、`SystemMonitoringPage` 与 `LoginPage`；未新建一套基础组件库。样板样式与双语资源分别位于 `orbit-preview.css`、`orbit-preview.tsx` 和 `i18n/orbit-preview/`。App 仅为 `/orbit-preview` 路由让出独立画布并沿用原认证守卫。

## 检查与限制

- `pnpm --filter @verix/frontend check`：类型、ESLint、Prettier、资产校验通过，登记项 184。
- `pnpm --filter @verix/frontend build`：通过；入口 JS 为 884.86 kB（gzip 279.95 kB），Vite 保留超过 500 kB 的既有警告。样板复用的资产模块懒加载包为 187.15 kB（gzip 35.57 kB）。尚未建立真实用户性能预算或在低性能设备上测量。
- Chromium 样板专项通过，覆盖视图切换、深浅主题、组件状态、权限拒绝、390/768/1280/1440/1920/2560px 无横向溢出。IAB 浏览器连接超时，因此使用项目 Playwright 在本机 8080 截图。截图使用明确的 fixture；业务功能最终验收仍需维护者执行。
- 未运行全量 E2E、跨浏览器、正式视觉基线更新或生产环境部署。现有正式截图基线保持 P06-FE-03 已批准状态。

## 视觉确认后待做

确认颜色与空间构图后，再把候选 Token 提取为全局基础、品牌、语义、场景、数据和材质层，扩充共享视觉组件、Storybook 与使用说明，并逐步迁移工作台、资产中心、平台管理、登录和个人中心。每个正式页面需复核真实数据、权限、深浅主题、无障碍与四种桌面宽度。旧视觉基线仅在逐张审核预期差异后更新。
