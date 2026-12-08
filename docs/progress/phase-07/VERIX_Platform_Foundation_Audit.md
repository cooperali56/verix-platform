# VERIX Phase 07.0 — Platform Foundation Audit

日期：2026-12-08
盘点对象：当前 `feat/frontend-v2` 工作树（HEAD `7770913`；盘点时 `git status --short` 为 140 条，目录折叠展开为 159 个未提交文件；Phase 07.0.1 报告写入后为 168 个文件/145 条）
范围：前端基础架构、ORBIT 设计体系、公共组件、全局交互、全局状态、可视化/动效、后端能力覆盖、测试与工程质量。
性质：**只读工程盘点**。本批未修改业务代码、未新增依赖、未执行破坏性测试、未提交。

## 1. 结论

VERIX 的平台基座已经不是“空壳”：登录、首页、用户与权限、个人设置、系统设置均有真实路由、真实 API、权限守卫和自动化证据。但当前更接近 **可运行的产品基座**，还不是 **可复用的平台资产库**。

最重要的结论：

1. **设计 Token 已完整建立，但未完全执行。** 颜色、排版、间距、Surface、圆角、阴影、动效均有 Token；生产源码仍有 155 处非 Token 字号、14 处直接颜色值，其中 11 处集中在主题预览缩略图。
2. **组件数量充足，公共资产采用率不均。** 已登记 39 个组件、5 个布局；但 `PageHeader`、`WorkspaceHero`、`Timeline`、`FilterGroup`、`ManagementPage`、`MetricOverview` 没有实际页面采用，`MetricCard` 仅在开发 Playground 使用，`Metric` 只被未采用组件间接使用。
3. **核心交互成熟，但“全局”能力仍是页面拼装。** Command Palette、Ctrl/⌘K、菜单、确认框、抽屉分别可用；快捷键监听在首页、个人设置、用户与权限、系统设置中重复实现；Drawer/ConfirmDialog/UserMenu/RowActionMenu 没有完整焦点陷阱或方向键菜单模型。
4. **全局状态覆盖大部分页面，但缺少统一状态语言。** 403、404、登录过期、网络/超时、加载、骨架、空数据、局部失败、成功/失败都有实现；没有独立 500 页面、全局离线状态、全局会话过期弹层，路由级加载只覆盖开发 Playground。
5. **后端能力覆盖基础平台，但存在未闭环能力。** 44 个 OpenAPI 路径、56 个操作、24 个权限点；任务提交、任务 SSE、系统 SSE、项目创建、角色详情、`frontend_asset:read` 没有前端入口。平台配置的 `default_theme/default_locale/default_density/platform_name` 只在“系统信息”展示，没有在应用启动/运行中消费。
6. **配置写权限存在权限语义不一致。** 前端以 `config:update` 决定可编辑；后端 `update_configuration` 额外要求 `actor.access.super_admin`。非超管的自定义角色会出现“表单可编辑、保存 403”。
7. **测试数量可观，但质量门禁存在真实缺口。** 单元 97、后端 33、全量 Chromium 69（3 跳过）、设置三浏览器 30、视觉 43 通过；前端行覆盖 43.72%、后端 57%，低于后端 80% 初始目标；视觉基线只有 macOS，CI 在 Ubuntu 上按 `{platform}` 查找 Linux 基线会失配；没有当前 Storybook，也没有执行安全扫描/真实集成探针。
8. **文档与实现存在漂移。** `docs/architecture/01-TECH-STACK.md` 仍写 Tailwind/shadcn/TanStack/Zustand/Axios/i18next/Storybook/MSW，实际前端是 CSS Modules + Fetch + React Context；组件清单把 `Toast` 登记为组件，但实际导出是 `ToastProvider/useToast`；`ModuleTabs/ModuleLayout` 被文档描述为模块页机制，生产路由并未使用。

## 2. 盘点方法与证据

- 静态阅读：`apps/frontend/src`、`apps/backend/src`、`apps/frontend/tests`、`apps/frontend/e2e`、`docs/design`、`docs/architecture`。
- 生成式证据：组件登记文件、OpenAPI 生成的 `schema.d.ts`、设计 Token、Playwright 配置、CI workflow。
- 实际执行（2026-12-08）：
  - 前端 `tsc --noEmit`、ESLint、Prettier。
  - 组件登记检查、色彩对比度检查、旧色板扫描。
  - Vitest 20 文件 / 97 项；Vitest coverage。
  - Vite production build。
  - 后端 Ruff、Ruff format、Pyright（显式 venv Python）、Import Linter、Pytest 33 项、pytest-cov。
  - 最近一次全量 Chromium E2E 69 通过 / 3 跳过；设置 Firefox+WebKit 30 通过；视觉 43 通过。
- 未执行/未验证：完整三浏览器全量 E2E、Linux 视觉基线、Storybook 构建、Gitleaks/Trivy/pip-audit/pnpm audit、真实账号全链路、Compose 集成探针、Alembic 迁移检查、OpenAPI 类型再生差异检查。
- 所有判断均以代码路径/命令结果为依据；没有用文档描述替代实现检查。

## 3. 前端基础架构

### 3.1 实际技术栈

| 类别 | 实际实现 | 证据 |
|---|---|---|
| UI | React 19.3.1 + TypeScript 5.9.3 strict + Vite 8.4.0 | `apps/frontend/package.json`、`tsconfig.json` |
| 路由 | React Router DOM 7.18.7，`createBrowserRouter` | `src/app/router.tsx` |
| 样式 | CSS Modules（55 个）+ 全局 CSS + CSS Variables | `src/**/*.module.css`、`styles/tokens.css` |
| 图标 | `lucide-react` 1.88.0；45 个文件直接导入，另有 `Icon` 包装 | `package.json`、组件 |
| 状态 | React Context + `useSyncExternalStore`；无 Zustand/Redux/TanStack Query | `modules/auth/auth-provider.tsx`、`design-system/theme.tsx` |
| HTTP | 原生 `fetch` 封装，15s timeout、AbortSignal、CSRF header | `src/shared/api/client.ts` |
| 表单 | 受控组件 + 页面级校验；无 React Hook Form/Zod | 登录、账号、系统配置页面 |
| 测试 | Vitest/RTL、Playwright、axe-core | `vitest.config.ts`、`playwright.config.ts` |
| 质量 | tsc、ESLint、Prettier、组件注册、对比度、旧色板、Import Linter | `package.json`、`Makefile` |
| 构建 | Vite 单页构建；应用页面多为同步导入，仅 `/design` 懒加载 | `src/app/router.tsx` |

### 3.2 目录与规模

- 前端 `src`：157 个文件；74 个 `.tsx`、26 个 `.ts`、57 个 `.css`；约 30,448 行（ts/tsx/css）。
- 后端 `src`：69 个 `.py`；约 5,765 行。
- 模块：`app`、`design-system`、`layouts`、`modules/{auth,home,access,users,roles,permissions,account,platform}`、`pages`、`shared`。
- `modules/access` 是统一壳；`users/roles/permissions` 保留独立 API 与页面实现，由 `AccessWorkspacePage` 组合。
- `modules/platform` 是 System Console 壳和七个平台视图。

### 3.3 路由体系

| 路由 | 页面/守卫 | 数据 |
|---|---|---|
| `/login` | 登录 | 匿名 |
| `/recover` | 账号恢复 | 匿名 |
| `/app` | AppShell + Home | 登录 |
| `/app/account` | 个人设置 | 登录 |
| `/app/settings` | 重定向首个可用视图 | 权限 |
| `/app/settings/users|roles|permissions` | AccessWorkspacePage | `user:read` / `role:read` / `permission:read` |
| `/app/platform` | SystemConsoleLayout → `/health` | 登录 |
| `/app/platform/{health,general,security,audit,tasks,schedule,about}` | 七视图 | `system:read`/`config:read`/`audit:read`/`task:read` |
| `/design` | 开发专用 Design Playground | 仅 dev |
| `*` | NotFoundPage | 无 |

- `RequireAuth` 处理 unknown/anonymous/error；`RequirePermission` 处理 403。
- 登录失效通过 `authSession` 刷新失败 → anonymous(expired) → `/login`，登录页显示过期消息。
- 面包屑由 `Breadcrumbs` 根据 Navigation Registry 生成，但当前页面只显示“分组 / 模块”，不显示页面名；这是实际缺陷，不是文档问题。

### 3.4 主题与状态

- `ThemeProvider` 支持 `dark/light/system`，localStorage key `verix-theme`，跨标签同步，`prefers-color-scheme` 监听，预览/清除预览。
- `default_theme` 后端配置未被 ThemeProvider 使用；默认仍是本地 dark/localStorage。
- `default_locale/default_density` 没有应用层消费；平台默认值只在 `/about` 显示。
- 认证 access token 仅内存，refresh 依赖同源 Cookie；请求写方法加 `X-Verix-CSRF: 1`；`apiClient` 统一 401/403 hook。

## 4. ORBIT 设计体系

### 4.1 Token 覆盖

| Token 类别 | 状态 | 证据/说明 |
|---|---|---|
| Color | READY | `tokens.css` 深/浅两套语义色、Surface ramp、状态色、侧栏/Auth 固定品牌面 |
| Typography | READY | `font-sans/mono`、display/hero/metric/page/section/content/body/small/caption、leading/weight/letter |
| Spacing | READY | 4–64px 九级 + page/section/shell gutter |
| Surface | READY | `surface-0..4` + workspace/content/subtle/elevated/feature 语义映射 |
| Radius | READY | sm/md/lg/xl/full |
| Shadow | READY | sm/md，深/浅不同透明度 |
| Motion | READY | fast/base/slow/phase/enter/theme/ambient + ease |
| Chart | MISSING | 没有 `--vx-chart-*`；首页折线图、健康环使用页面 CSS/语义色 |
| Theme | READY | dark/light/system；无手动减少动效开关 |

### 4.2 Token 执行问题

- 非 Token `font-size`：**155 处**（`grep` 排除 `var(--vx-text`），集中在 home/access/account/platform 页面；字号出现 10/11/13/17/18/22/25/30/32/34/35/40 等离散值。
- 直接颜色值：**14 处**，11 处在 `modules/account/account-settings-page.module.css` 的主题预览缩略图（`#10110f/#f0eee8/#35271f/#cff65c/#92988c/#262823/#30332c/#d1d9c4/#dedbd2/#454a3f`），另外 3 处是首页/登录遮罩的 `rgb(0 0 0)`。预览缩略图可以保留“主题快照”语义，但应抽成 `--vx-theme-preview-*` 或明确例外。
- Token 别名大量存在（`bg-canvas`/`surface-0`、`bg-surface`/`surface-2`），属于语义别名，不是重复定义；未发现两套同名主题体系。
- 页面级硬编码字号与 Token 的 page/section/content 比例不一致，导致 Deep Black 精修后仍存在“同层级标题不同字号”的风险。

## 5. 公共组件资产

完整逐项记录见 [VERIX_ORBIT_Component_Inventory.md](VERIX_ORBIT_Component_Inventory.md)。

摘要：

- 登记组件 39 个、布局 5 个；组件登记检查通过。
- 高频采用：Button、Input、Surface、StatusBadge、EmptyState、ErrorState、Skeleton、DataTable、Pagination、ConfirmDialog。
- 低频/孤儿：PageHeader（仅导出）、WorkspaceHero（仅导出）、Timeline（仅导出）、FilterGroup（仅导出）、ManagementPage（仅导出）、MetricOverview（仅导出）、MetricCard（仅 Playground）、ModuleTabs/ModuleLayout（仅测试）。
- 重复/分叉：
  - 首页与系统运行状态各自实现健康环；首页指标卡与平台指标卡不使用 `Metric/MetricCard`。
  - 用户菜单头像与 `Avatar` 组件重复；用户菜单/行操作菜单各自实现弹层和键盘逻辑。
  - 页面级 h1、配置侧栏、数据 Inspector、日志 `<pre>`、权限分布条均为页面私有实现。
  - 平台数据页已使用固定 Inspector，调度编辑仍用 Drawer；两种详情呈现并存。
- 登记准确性问题：`feedback.toast` 登记名称为 `Toast`，实际源文件只导出 `ToastProvider/useToast`；`layout.module-tabs/module-layout` 登记为生产布局，但生产路由未使用，只有 `tests/app-shell.test.tsx` 使用。

## 6. 全局公共交互

完整矩阵见 [VERIX_Global_Interaction_Matrix.md](VERIX_Global_Interaction_Matrix.md)。

关键问题：

- 面包屑缺少当前页面名，且 `aria-current` 落在模块而非页面（`topbar.tsx:22-40`）。
- `Drawer`、`ConfirmDialog`、`UserMenu`、`RowActionMenu` 没有焦点陷阱；`Drawer/Confirm` 只做初始 focus/Escape/恢复，Tab 可离开弹层。
- `RowActionMenu`/`UserMenu` 没有 ArrowUp/Down/Home/End 菜单键盘模型；`RowActionMenu` 仅 Escape/外部点击。
- 移动端侧栏没有 Escape 关闭和焦点陷阱；打开后背景仍可 Tab。
- 快捷键没有全局注册：首页、个人设置各 section、Access、System Console 各自注册 document `keydown`；Ctrl/⌘K 行为需要逐页维护。
- Tooltip 只有侧栏折叠态 CSS `::after`；无通用 Tooltip。Popover 无通用组件；用户菜单、行操作菜单是两套自定义浮层。
- 没有路由切换过渡；应用页面同步导入，路由级 loading 仅开发 Playground。
- 搜索组件 `SearchInput` 仅 Access 三人页使用；平台审计/任务/调度使用原生 input/select，搜索语义不统一。

## 7. 全局页面状态

完整矩阵见 [VERIX_Global_State_Matrix.md](VERIX_Global_State_Matrix.md)。

- 403：`RequirePermission` + 页面级 403 EmptyState，READY。
- 404：`NotFoundPage`，READY；缺专门单元/E2E（有路由兜底）。
- 500：无独立 500 页面；`RouteErrorBoundary` 显示通用“页面加载失败”，API 500 由各页 ErrorState 承接，IMPROVE/MISSING 专用状态。
- 网络/超时：`apiClient` 统一 ApiError network/timeout；页面 ErrorState/Alert 可重试，READY但无全局离线提示。
- 登录过期：`authSession` 过期 → 登录页消息，READY。
- 加载/骨架/空/无搜索结果/无权限/局部失败/成功/失败：均有实现，但模式分散在各页，缺少统一状态组件契约和状态测试命名。
- 全局未知异常：`AppErrorBoundary` + `RouteErrorBoundary`，READY但只提供重新加载/返回。
- 无全局 session-expired modal、无全局 offline banner、无统一 action-pending 状态。

## 8. 可视化与动效

| 资产 | 实现 | 复用 | 状态 |
|---|---|---|---|
| 首页任务趋势图 | `modules/home/task-activity-chart.tsx` 自绘 SVG，真实任务数据 | 仅首页 | IMPROVE（无 Chart Token/组件） |
| 首页健康环 | `modules/home/health-card.tsx` SVG | 与平台运行状态环重复 | DUPLICATE |
| 平台服务健康环 | `modules/platform/health-page.tsx` `ServiceRing` | 与首页环重复 | DUPLICATE |
| 指标卡 | 首页自定义 `overview-card`、平台 `metrics` CSS；公共 `Metric/MetricCard` 低采用 | 低 | IMPROVE |
| 权限分布 | `account-settings-page.tsx` flex 比例条 + 分组 | 仅个人设置 | IMPROVE（可复用） |
| 任务进度 | 文本 `progress%`，无统一进度条 | 页面私有 | IMPROVE |
| 日志 | 审计 `<pre>` JSON、任务 attempts 列表 | 无 LogViewer | MISSING |
| 时间线 | 公共 `Timeline/TimelineItem` | 未采用 | IMPROVE/孤儿 |
| 动效 | CSS tokens + 全局 reduced-motion；登录 Orbit 动画、Spinner/Skeleton | 页面/组件 | READY |

动画实际值：5 处非 Token 时长（Access 350ms、Orbit 10s/3s、Skeleton 1.6s、Spinner 900ms）；全局 `prefers-reduced-motion` 和组件级 reduced-motion 已覆盖。无 Motion 库，符合当前依赖。

## 9. 后端能力覆盖

完整映射见 [VERIX_Backend_Capability_Coverage.md](VERIX_Backend_Capability_Coverage.md)。

- 后端模块：identity、audit、tasks、projects、system；FastAPI 模块化单体 + Celery Worker/Beat。
- OpenAPI：44 paths / 56 operations；权限点 24 个（含 `frontend_asset:read`）。
- 前端已接：登录/刷新/退出、用户/角色/权限、个人资料/密码/会话/登录记录、审计目录/列表/详情/导出、配置读改、健康、任务列表/详情/取消/重试/状态、调度读改、版本/公开默认值、首页项目列表。
- 未接/未闭环：
  - `POST /tasks`（task:submit）无前端入口。
  - `/tasks/events`、`/system/events` SSE 无前端订阅。
  - `POST /projects`、项目详情无前端业务页面；首页只读项目列表。
  - `GET /identity/me` 未直接使用（refresh 已返回用户）。
  - `GET /identity/roles/{id}` 未直接使用（角色列表/更新代替）。
  - `frontend_asset:read` 只有权限定义，无实际 API/页面。
  - `taskCatalog` 前端封装无调用；任务 kind 标签在前端硬编码。
- 配置闭环问题：`default_theme/default_locale/default_density/platform_name` 写入后仅 `/about` 显示；没有启动引导消费，配置“保存后立即生效”对前端默认体验不成立。
- 安全：配置更新要求 super_admin，UI 只看 `config:update`；审计/任务/配置写路径均由后端 RBAC 最终裁决；审计快照对 password/token/secret/authorization 及 name/display_name/platform_name 做脱敏。
- 虚假数据：生产源码未发现 mock/示例业务数据；`design-playground` 是 dev-only 示例。缺失的历史指标、任务日志、设备/IP 不伪造。

## 10. 测试与工程质量

| 检查 | 命令/证据 | 实际结果 |
|---|---|---|
| 前端类型 | `tsc --noEmit` | 通过 |
| 前端 Lint | `eslint .` | 通过 |
| 格式 | `prettier --check .` | 通过 |
| 组件登记 | `check-frontend-v2-components.py` | 39 组件 / 5 布局 |
| 对比度 | `check-frontend-contrast.py` | 112 组通过 |
| 旧色板 | `check-frontend-legacy-colors.py` | 通过（运行时源码无旧 V2.1 值） |
| 单元 | Vitest | 20 文件 / 97 项通过 |
| 前端覆盖 | Vitest coverage | statements 41.97%、branches 37.51%、functions 40.29%、lines 43.72% |
| 构建 | Vite | 通过；JS 543.60 kB / gzip 162.16 kB，CSS 156.28 kB / gzip 23.58 kB，dist 692K |
| 后端 Lint/格式 | Ruff | 通过（97 files formatted） |
| 后端类型 | Pyright `--pythonpath .venv/bin/python` | 0 errors |
| Import Linter | `lint-imports` | 12 contracts kept |
| 后端测试 | Pytest | 33 passed |
| 后端覆盖 | pytest-cov | 57% line（3027 statements, 1722 covered） |
| Chromium 全量 | Playwright | 69 passed / 3 skipped（真实账号） |
| 设置跨浏览器 | Firefox+WebKit | 30 passed |
| 视觉 | Playwright visual | 43 passed（仅 darwin） |
| axe | 登录/首页/用户/角色/设置/设计系统 E2E | 通过当前检查；见各 spec |
| CI | `.github/workflows/quality.yml` | 配置完整；本次未运行 GitHub CI |
| 安全扫描 | `scripts/quality/security.sh` | 未执行（工具/网络未验证） |
| 集成探针 | `scripts/quality/ci.sh` | 未执行（需要 Compose 网关与真实服务） |
| Storybook | 当前 `package.json` 无 Storybook | 不存在；`artifacts/storybook` 为历史产物 |
| MSW | 当前依赖无 MSW | 不存在；测试使用 `page.route`/fetch mock |

> 环境注意：仓库 `.nvmrc` 为 26.13.1，本次本机 Node 为 24.21.0；前端检查仍通过，但未复现 CI Node 版本。`make check` 未作为单一命令执行，上述为等价分项检查。

### 视觉回归阻断

`playwright.config.ts` 使用 `{platform}` 基线路径；当前只有 `apps/frontend/e2e/visual-baselines/darwin/` 43 张。CI 在 `ubuntu-24.04` 执行 `make visual` 时会查找 `linux/`，没有基线。**Linux 视觉回归当前是 BLOCKED，不应把 macOS 43 通过当作跨平台门禁。**

## 11. 关键问题与风险

| ID | 问题 | 影响 | 风险 | 优先级 | 建议阶段 |
|---|---|---|---|---|---|
| FND-01 | Linux 视觉基线缺失，CI `make visual` 平台路径失配 | CI 视觉门禁无法在 Ubuntu 复现 | 高 | P0 | 07.6 |
| FND-02 | 配置默认值未被前端消费 | `default_theme/locale/density/platform_name` 写入无效 | 高 | P0 | 07.5 |
| FND-03 | 配置写权限前端/后端语义不一致 | 非超管 `config:update` 可编辑但保存 403 | 高 | P0 | 07.5 |
| FND-04 | Drawer/Confirm/菜单缺少焦点陷阱和方向键 | 键盘/读屏用户可离开弹层或无法操作菜单 | 高 | P1 | 07.1 |
| FND-05 | 面包屑缺当前页、aria-current 错位 | 导航定位不准确、可访问性语义错误 | 中 | P1 | 07.1 |
| FND-06 | 155 处非 Token 字号、14 处直接颜色 | ORBIT 视觉长期漂移 | 中 | P1 | 07.4 |
| FND-07 | Chart Token 缺失、图表/健康环/指标卡重复 | 视觉与改造成本 | 中 | P1 | 07.3/07.4 |
| FND-08 | 快捷键分散在各页，无全局注册 | 行为不一致、维护重复 | 中 | P1 | 07.1 |
| FND-09 | 组件孤儿/低采用（PageHeader、Timeline 等） | 资产库名不副实 | 中 | P1 | 07.3/07.4 |
| FND-10 | 500/离线/全局过期无专用状态 | 异常体验不一致 | 中 | P1 | 07.2 |
| FND-11 | 覆盖率低（前端 43.72% lines、后端 57%） | 回归风险 | 中 | P1 | 07.6 |
| FND-12 | 单 JS 543.60 kB，无应用路由拆包 | 首屏/弱网性能风险 | 中 | P2 | 07.6 |
| FND-13 | 技术栈/组件/ModuleTabs 文档漂移 | 误导后续建设 | 中 | P2 | 07.3/07.4 |
| FND-14 | 后端能力未闭环（task submit/SSE/projects） | 能力覆盖被高估 | 中 | P2 | 07.5 |
| FND-15 | 视觉、组件状态、状态矩阵测试不足 | 局部回归难发现 | 中 | P1 | 07.2/07.6 |
| FND-16 | 159 个未提交工作树文件（07.0.1 时 168 个） | 审计/回滚/CI 可重复性 | 高 | P0（流程） | 07.1 前 |

## 12. Phase 07 建议

- **07.1 全局公共交互**：focus trap、菜单键盘、Tooltip/Popover/Select、全局快捷键、面包屑、移动导航、路由过渡。
- **07.2 全局状态**：统一 500/离线/会话过期/局部失败/操作状态，建立状态矩阵测试。
- **07.3 ORBIT Design Lab**：组件状态实验室/Storybook 或现有 Playground 演进，覆盖 39 组件、5 布局、Chart/Health/Inspector 模式。
- **07.4 视觉一致性**：Token 采用率、Chart Token、主题预览例外、PageHeader/Metric/HealthRing/Inspector 统一、孤儿组件处置、文档同步。
- **07.5 功能与权限验收**：配置默认值消费、super_admin 语义、审计搜索/actor/时间、任务提交/SSE、项目边界、真实账号。
- **07.6 全平台回归**：Linux 基线、三浏览器全量、后端集成、安全扫描、覆盖率、拆包、CI。

详细 backlog 见 [VERIX_Phase07_Backlog.md](VERIX_Phase07_Backlog.md)。

## 13. 本批边界

- 未改业务代码、组件、Token、路由、接口或测试。
- 本报告是建设依据，不是 07.1–07.6 的实现验收。
- 真实账号、真实多服务、Linux 视觉、安全扫描、Compose 集成未验证，均已标记。
