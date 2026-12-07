# ADR-0012 · Frontend 2.0 工程基座与设计系统

状态：Accepted（Phase 01–03 已按此基座实现）

日期：2026-12-07

## 上下文

Phase 00 已归档并删除 Frontend 1.0 的页面、路由、布局、组件、样式、Storybook、E2E 与视觉基线，只保留最小占位入口。Frontend 2.0 需要在没有旧 UI 可复用、没有正式登录页和首页的前提下，先建立一套可验证的设计系统与工程基座。

约束来自 [执行包](../frontend-v2/README.md)、[Design System](../frontend-v2/01_DESIGN_SYSTEM.md)、[工程架构](../frontend-v2/02_ARCHITECTURE.md) 与 [前端 AI 约束](../frontend-v2/AGENTS.frontend.md)：

- 中文、默认深色、浅色可切换、曜石黑 × 鼠尾草绿、低密度、单侧栏方向。
- 不提前开发登录页、首页或业务页面；不修改后端、数据库和认证协议。
- 不复制旧 UI；Token 与公共组件统一管理；视觉原型先于页面代码。
- 依赖必须评估并锁定；测试必须真实执行。

## 决策

### 1. 运行时与构建

保留已锁定的 React 19.3.1、TypeScript 5.9.3、Vite 8.4.0、Vitest 5.1.2、Node.js 26.13.1 与 pnpm 11.1.3。它们已在 Phase 00 的构建链中验证，且满足 React Router 7 的 Node 要求。

### 2. 路由

采用 **React Router 7.18.7 library mode**（`createBrowserRouter` + 手动路由表），不恢复 Frontend 1.0 的 TanStack Router 文件式路由和生成路由树。Phase 01 只有 `/` 基座、开发环境 `/design` 预览和 `*` 未找到路由；正式登录/首页路由由后续阶段加入。

`/design` 仅在 `import.meta.env.DEV` 为真时注册，并使用 `lazy` + `Suspense`。生产构建不包含该路由，也不产出预览 chunk（已通过 `pnpm build` 产物核对）。后续若需要独立预览构建，必须新开显式开关，不得默认进入生产。

### 3. 样式与主题

采用 **CSS Custom Properties + CSS Modules**：

- `src/design-system/styles/tokens.css` 是唯一语义 Token 源，定义深色默认值和 `[data-theme='light']` 覆盖。
- 组件只消费 `--vx-*` 语义变量，不硬编码品牌色；`scripts/check-frontend-v2-components.py` 扫描设计系统源码中的十六进制颜色。
- 主题 Provider 负责运行时切换、`localStorage` 持久化、跨标签页同步和 `color-scheme`/`theme-color` 更新。
- `index.html` 首屏内联脚本在首次绘制前读取 `verix-theme` 并写入 `data-theme`，避免深色/浅色闪烁。

不引入 Tailwind：Phase 01 的样式面以 Token、布局和组件状态为主，CSS Modules 足够，且减少构建插件、类名约定和设计漂移风险。后续若真实页面规模证明需要工具类，可另开 ADR。

### 4. API 客户端

采用 **原生 Fetch** 封装（`src/shared/api/client.ts`），不引入 Axios：

- 同源相对路径、统一 `Accept`、JSON 序列化、`X-Verix-CSRF: 1`、`credentials: same-origin`。
- 访问令牌由认证会话提供，内存保存；不写入持久化存储。
- 统一超时、`AbortSignal` 取消、网络/超时/取消错误映射。
- 401/403 通过会话钩子处理；刷新与登录请求显式关闭钩子，避免递归。
- 类型来自 `apps/frontend/src/api/generated/schema.d.ts`，由 `make api-generate` 生成，禁止手改。

### 5. 状态与认证

采用 **React Context + `useSyncExternalStore`** 的轻量认证会话：

- 状态为 `unknown | anonymous | authenticated | error`，认证信息只保留在内存。
- 启动时调用 `/identity/refresh` 恢复会话；401 视为未登录，网络错误进入可重试的 `error`。
- 受保护请求返回 401 时尝试一次刷新；刷新失败转为匿名。
- `RequireAuth` 提供 pending、未登录重定向、错误重试和已登录渲染；Phase 01 尚无受保护业务路由，组件已单测。

不引入 Zustand：Phase 01 只有主题和认证两个小型共享状态，Context + 外部 store 足够。不引入 TanStack Query：本阶段没有正式业务数据页，服务端缓存应在 Phase 02/03 以真实 API 需求为基础再选型，避免过度设计。

### 6. 组件与图标

采用原生 HTML 控件 + CSS Modules 实现最小控件集，不引入 Radix/shadcn 或整套后台模板：

- Button、Input、PasswordInput、Label、FormField、Checkbox、Link、Icon、Spinner、Alert、Toast、Skeleton、StatusBadge、EmptyState、ErrorState、ThemeProvider、ThemeToggle。
- 复选框使用原生 `input` 语义；Toast 使用 `role=status/alert` 与关闭按钮；表单字段自动连接 `aria-describedby`/`aria-invalid`。
- 图标使用 Lucide React 1.88.0；装饰性图标默认对辅助技术隐藏。
- 复杂浮层、数据表格、流程画布等不在 Phase 01 范围，待真实页面需要时评估 Radix 等成熟原语。

### 7. 质量门禁

- Vitest + Testing Library + jsdom：主题、表单、反馈、API 客户端、认证会话、访问守卫、基座页与 Playground smoke。
- Playwright 1.64.0：Chromium、Firefox、WebKit 功能测试；Chromium 视觉基线（macOS）和 axe WCAG 2 A/AA 扫描。
- `docs/design/frontend-v2-components.json` + `scripts/check-frontend-v2-components.py`：校验组件 ID、源码、导出、测试路径、状态字段和 Token 颜色纪律。
- 生产构建核对 `/design` 不注册、不产出预览 chunk。

macOS 27 + 本地桌面沙箱下 Firefox 需要独立应用数据目录并关闭内容/RDD/GMP 子沙箱；该配置只存在于 `e2e/fixtures.ts`，不改变产品安全策略，Linux CI 不受影响。

## 备选方案与取舍

| 方案 | 取舍 |
|---|---|
| TanStack Router / 文件式路由 | 类型化程度高，但会重新引入 codegen 和旧路由结构；Phase 01 路由很少，手动表更直接。 |
| TanStack Query | 适合真实服务端缓存，但本阶段无业务数据页；提前引入会产生无消费者抽象。 |
| Zustand | 适合复杂客户端状态；本阶段主题和认证可由 Context/外部 store 覆盖。 |
| Tailwind | 开发快，但 Token 到工具类的映射需要额外治理；CSS Modules 让语义 Token 成为唯一颜色源。 |
| shadcn/Radix 全套 | 无障碍基础成熟，但 Phase 01 控件以原生语义为主；待复杂浮层出现后再按需引入。 |
| Storybook | 组件隔离展示成熟，但需要额外构建链；开发专用 Playground 已覆盖本阶段验收，后续阶段可重新评估。 |

## 后续扩展（已发生）

Phase 02 在该基座上增加 Auth Layout、登录页、认证流程与受保护路由；Phase 03 增加 App Shell、权限导航配置、首页与真实项目/任务读取。均未改变本 ADR 的技术选型，也未新增运行时依赖；页面级权限守卫 `RequirePermission` 和导航过滤在 Phase 03 落地。

## 影响

- 前端目录、组件 API、Token 和测试入口固定下来，后续登录/首页可直接复用。
- 生产包不包含设计系统预览；开发环境可通过 `/design` 验收。
- 服务端缓存、复杂浮层、表格/图表、国际化框架仍未选型，避免把 Phase 01 变成业务实现。
- 认证只处理刷新与 401，不实现登录页；登录表单、错误文案和并发提交在 Phase 02 验收。
- 视觉基线目前为 macOS；Linux 基线待 CI 环境固定后补充。

## 验证、迁移与回退

验证命令见 [Phase 01 报告](../progress/fe2-01.md)：`pnpm check`、`pnpm test`、`pnpm build`、`make test-e2e`、`make visual`、`make api-check`、后端回归与生产预览核对。

本 ADR 不涉及数据库迁移。回退方式：

```sh
git revert <FE2-01 提交 SHA>
# 或回到 Phase 00 基线
git switch -c restore/fe2-00 <FE2-00 提交 SHA>
```

回退后前端回到无设计系统的占位入口；后端、API 契约、认证与数据不受影响。

## 关联

- 被替代：[ADR-0007 前端模块边界与状态所有权](0007-frontend-modules-and-state.md)、[ADR-0009 UI/UX 设计体系与组件治理](0009-ui-system-governance.md)、[ADR-0010 平台分组与 URL 驱动的页面标签](0010-route-driven-platform-navigation.md)。
- 后续：[Frontend 2.0 执行包](../frontend-v2/README.md)、[组件登记](../design/frontend-v2-components.json)、[前端工程规范](../standards/04-FRONTEND-STANDARD.md)。