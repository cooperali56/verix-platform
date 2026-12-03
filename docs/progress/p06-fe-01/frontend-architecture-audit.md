# VERIX 前端架构现状调查

调查日期 2026-12-02，基线 `dev` / `fd6c543e06c54455b2c5f53aa034c9f8a6baf221`。调查基于源码、锁定包声明与历史验证记录。执行前 `git status --short --branch` 为 `## dev...origin/dev`，无未提交改动。`docs/progress/p055-07a.md` 记录单套常驻 `verix-dev`、8080 入口与历史测试结果，本批未启动第二套环境，也未对服务作写操作。

## 技术栈与工程结构

| 层次 | 实际版本或实现 | 依据 |
|---|---|---|
| 核心 | React 19.3.1、React DOM 19.3.1、TypeScript 5.9.3、Vite 8.4.0、Tailwind CSS 4.3.5 | `apps/frontend/package.json:23-43,69-77` |
| 路由与数据 | TanStack Router 1.170.46、TanStack Query 5.108.4、Zustand 5.1.0、Axios 1.21.1 | `apps/frontend/package.json:25-42` |
| UI | Radix UI 1.8.1、cmdk 1.1.1、Lucide React 1.84.0、Sonner 2.0.8、tw-animate-css 1.4.0 | `apps/frontend/package.json:29-43` |
| 国际化 | i18next 27.2.10、react-i18next 18.0.3 | `apps/frontend/package.json:31-37` |
| 工程检查 | ESLint 9.39.5、Prettier 3.10.1、Vitest 5.1.2、Playwright 1.64.0、Storybook 10.6.9 | `apps/frontend/package.json:45-77` |
| 工具链 | Node 26.13.1、pnpm 11.1.3，在根包声明中锁定 | `package.json`、`pnpm-lock.yaml` |

前端源码位于 `apps/frontend/src`。`main.tsx:1-22` 装载字体、设计系统 CSS 并挂载应用。`app/` 拥有 App、Router、模块清单、查询客户端与工作区导航组装。`routes/` 现有 16 个文件式路由源码，生成的 `routeTree.gen.ts` 由工具维护。`features/` 有 11 个模块目录，包含页面、查询与业务组件。`components/ui/` 有 18 个生产 TSX 组件族，另有 2 条共享 Story。`design-system/` 管理样式、主题、密度、字体；`api/` 管理客户端与生成契约；`i18n/` 为 12 个命名空间提供简中和英文资源。统计采用文件/目录口径，不把文件数等同于组件数。

## 应用入口、路由与导航

`app/router.ts:9-34` 创建 TanStack Router，使用文件式生成路由树。路由文件通过 feature 公开入口接入页面，如 `routes/tasks.tsx:1-15`。`app/modules.ts:20-199` 是显式模块清单，声明模块 ID、依赖、路由 ID、权限、导航区域、顺序和图标；`app/workspace-navigation.ts:6-28` 从声明组装工作区入口。`app/module-registry.ts:33-198` 检查注册与依赖；前端架构测试进一步校验路由和模块图。用户可见的侧栏、面包屑、命令面板和可调 Copilot 分栏由 `features/workbench/shell.tsx:57-355` 组合。`features/workbench/platform-page-tabs.tsx:49-101` 用 URL、查询参数和片段决定平台管理页内 Tab。

当前 `gallery` 在 `app/modules.ts:87-102` 注册 `/components`，设置 `sidebarLabel:false`，所以它在命令面板和现有链接可达，在侧栏无可见入口。其页面 `features/gallery/index.tsx:18-104` 仅提供按钮、反馈状态、Token 色块与本地化预览；它不能代表拟议的完整前端资产中心。业务导航现有可见聚合入口见 `docs/standards/15-NAVIGATION-AND-PROJECT-CONTEXT.md`。

## 模块依赖、公共层与资产复用

`docs/standards/04-FRONTEND-STANDARD.md:39-55` 将 App、Modules、Shared 分为三层。跨 feature 访问通过其 `index.ts(x)` 公开入口，并在 `app/modules.ts` 显式声明依赖。`eslint.config.mjs:35-130` 使用 Boundaries 和受限导入控制层次，`tests/module-boundaries.test.ts:24-188` 解析 TypeScript 导入图，覆盖别名、相对路径、重导出及可静态解析的动态导入。共享 UI 原语只在 `components/ui` 持有 Radix/cmdk 包装，业务 feature 从共享路径使用。`components/ui/button.tsx`、`dialog.tsx`、`data-table.tsx`、`feedback.tsx` 等是实际复用资产。`docs/design/COMPONENTS.md` 已列用途与基本参数，但缺乏消费者、状态、覆盖率与机器可读索引。

业务模块内部有稳定但未公共化的字段与筛选组合。`features/accounts/fields.tsx:8-59` 的 Field/FormError/AccountForm 属于账号模块；`features/audit/index.tsx:126-258` 的 EventFilters 属于审计；`features/tasks/presentation.tsx:46-81` 的状态和进度仅服务任务。`features/system/index.tsx:14-115` 的 SystemHealth 通过其公开入口被工作台和配置页面复用，是“模块拥有、跨模块公开消费”的现成案例。完整清单见本目录 `frontend-asset-manifest.json`。

## CSS、主题、状态与 API

`design-system/styles.css:6-97` 将颜色、排版、圆角、阴影、层级与动效变量映射到 Tailwind 4 的 `@theme inline`。`theme.ts:14-63` 保存 light/dark/system 偏好，`density.ts:4-44` 保存 auto/compact/standard/comfortable；主 CSS 同时使用工作台媒体断点和主区容器查询。全局 `.page` 的 72rem 上限及居中规则影响多数管理页面，详见 `frontend-consistency-audit.md`。

`features/workbench/store.ts:16-111` 用 Zustand 保存侧栏、Copilot 与分栏偏好，认证状态也由 Zustand 管理。`app/query-client.ts:3-36` 和 `app/app.tsx` 按身份创建服务端缓存域；`api/client.ts:14-195` 负责同源 URL、认证、超时、取消和错误映射。各 feature 在自己的 `api.ts` 或页面中持有查询键、请求、mutation 与局部 React 状态。`i18n/index.ts:29-117` 同步装载中英文命名空间，默认简中。生成的 `api/generated/schema.d.ts` 来自后端 OpenAPI，禁止手改。

## 构建、测试与 CI

`apps/frontend/package.json:7-20` 的 `check` 依次执行路由生成、TypeScript、ESLint、Prettier；`build` 运行类型检查和 Vite。Vitest 单元与架构测试位于 `tests/`。Storybook 由 `.storybook/main.ts` 配置，现有共享 Story 两条、设置 Story 一条；`storybook-tests/list-management.spec.ts` 使用 Playwright 检查隔离样例。`e2e/` 按工作流覆盖 Chromium、Firefox、WebKit，并通过 axe 检查部分页面。`e2e/visual.spec.ts` 比对设置页四张 macOS 正式基线。

`Makefile:117-164` 提供 check/test/build/test-storybook/test-e2e/visual/ci。`.github/workflows/quality.yml` 固定依赖安装并运行统一门禁；`scripts/quality/ci.sh:10-95` 串联静态、单元、Storybook、构建、隔离集成、三浏览器、视觉和安全检查。`docs/progress/p055-07a.md` 记录历史功能回归通过，但严格安全门禁仍被既有后端与网关 CVE 阻断。本批只做静态盘点，不以历史通过记录冒充本次重新执行结果。

## 开发规范覆盖

`AGENTS.md` 是工程统一入口，`CLAUDE.md` 和 `.cursor/rules/project.mdc` 引用同一套规则。`docs/standards/04-FRONTEND-STANDARD.md` 规定目录、模块边界、状态、API、国际化和接入检查；`docs/design/05-UI-DESIGN-SYSTEM.md`、`COMPONENTS.md`、`PAGE-PATTERNS.md` 规定视觉 Token、共享组件与页面模式；`docs/design/UI-DELIVERY-CHECKLIST.md` 要求双主题、键盘、可访问性、响应式与视觉确认。`docs/standards/08-TESTING-STANDARD.md` 与 `09-AI-DEVELOPMENT.md` 管理质量门禁、证据和 AI 交接。

上述规范足以为常规页面和组件开发提供基本约束，且 ESLint、Vitest、Playwright 已落实部分自动检查。对人工和 Codex 后续持续沉淀资产，仍缺“每项资产的状态、真实消费者、Story 与测试证据”统一索引和源码变更时的自动漂移检查；自动规则也无法代替设计判断和人工视觉验收。见 `tests/ui-governance.test.ts:160-190` 与 `docs/design/UI-DELIVERY-CHECKLIST.md`。

## 扩展能力与限制

现有模块清单、公开入口、类型化路由、权限元数据、会话范围缓存和自动边界检查，为新 feature 接入提供了基础。资产门户若只展示代码中已有资产，可作为独立 `features/<id>`，依赖 Shared 的公开组件与静态 manifest，避免业务模块反向依赖门户。组件展示与生产页面需导入同一源码，Storybook 可承担隔离预览。

需要补齐的管理能力包括机器可读资产索引、资产状态与测试映射、代码与文档漂移检查，以及按页面性质决定主区宽度的规范。静态架构测试不能解析所有计算式导入、`import.meta.glob`、非 TS 资源和生成代码，规范 `docs/standards/04-FRONTEND-STANDARD.md:55` 已要求人工审查这些边界。`docs/standards/04-FRONTEND-STANDARD.md:13` 将 DataTable 描述为基于 TanStack Table/Virtual，现有 `components/ui/data-table.tsx:1-49` 实际只是只读原生 table 组合，这项文档偏差需要在后续规范整理中纠正。

## 编号冲突

`TASKS.md:31` 和 `docs/progress/10-IMPLEMENTATION-PLAN.md:21` 已将 P06-01 定义为“首个业务模块需求设计”。本次用户授权的“P06-01 前端架构与资产全面盘点”与其冲突。本批记录暂用 `P06-FE-01` 作为文档目录标识，原历史任务编号和内容保持原样，最终编号由维护者审核决定。
