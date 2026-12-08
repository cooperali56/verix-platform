# VERIX ORBIT 组件资产清单

日期：2026-12-08
范围：`apps/frontend/src/design-system` 的公共组件/主题/provider、`layouts`、页面级复合组件、缺失的公共能力。
方法：以源码导出、实际 import 使用、`docs/design/frontend-v2-components.json`、单测/E2E 为准；不以组件名或文档宣称判断。
状态：READY / IMPROVE / MISSING / DUPLICATE / BLOCKED / EXCLUDED。

## 1. 摘要

- 公共组件登记 **39** 个，布局 **5** 个；登记校验通过（39/5）。
- 逐项盘点：**26 READY、13 IMPROVE**；5 个布局中 **3 READY、2 DUPLICATE（仅测试/非生产）**。
- 采用率高的基础件：Button、Input、Surface、StatusBadge、EmptyState、ErrorState、Skeleton、DataTable、Pagination、ConfirmDialog。
- 资产库主要问题不是“缺组件”，而是 **孤儿组件、页面私有实现、重复实现、低采用**。

## 2. 公共组件（39）

字段说明：主题=是否使用 CSS Variables 并适配深/浅；“资产”=是否适合继续作为 ORBIT 公共资产；键盘/无障碍按源码与现有测试记录。

### 2.1 核心、控件与表单（19）

| # | 组件 | 文件 | 实际使用页面 | 主要 Props / 状态 | 主题 | 键盘/无障碍 | 重复/问题 | 资产 | 状态 |
|---|---|---|---|---|---|---|---|---|---|
| 1 | ThemeProvider | `design-system/theme.tsx` | 全应用根节点 | `children`；dark/light/system、preview、persisted、cross-tab | 是 | 无交互；`applyTheme` 设置 dataset/meta | 默认值未消费后端 `default_theme` | 是 | READY |
| 2 | ThemeToggle | `components/theme-toggle.tsx` | TopBar、登录、Playground | `compact`；dark/light | 是 | button/focus/可访问名 | 仅切换深/浅，不含系统菜单 | 是 | READY |
| 3 | BrandMark | `components/brand-mark.tsx` | AuthLayout、Sidebar、About、登录 | `size(sm/md/lg)`、`label`、`className` | 是 | 装饰/命名两种模式 | 无 | 是 | READY |
| 4 | CommandPalette | `components/command-palette.tsx` | Home、Account、System Console | `open`、`items`、`onSelect`、`onClose`、`placeholder`、`emptyText`、`kicker`；closed/open/results/empty/keyboard-active | 是 | combobox/listbox、Arrow、Home/End、Enter、Escape、Tab 焦点循环 | 快捷键监听在 4 个页面重复；无全局入口 | 是 | READY |
| 5 | Button | `components/button.tsx` | 24+ 文件 | variant(primary/secondary/ghost/danger/xl)、size、loading、图标 | 是 | 原生 button、focus、disabled | 无 | 是 | READY |
| 6 | Input | `components/input.tsx` | 登录/账号/角色/用户/平台/Playground | size、error、leading/trailing icon、原生 input | 是 | label/描述由 FormField 组合 | 无 | 是 | READY |
| 7 | PasswordInput | `components/password-input.tsx` | 登录、账号、恢复、Playground | 显隐、disabled/error | 是 | 显隐 button、可访问名 | 无 | 是 | READY |
| 8 | Label | `components/label.tsx` | 主要经 FormField 使用 | required、hint | 是 | htmlFor/required | 直接使用少 | 是 | READY |
| 9 | FormField | `components/form-field.tsx` | 登录/账号/角色/用户/平台/恢复 | id、label、hint、error、extra、required、children | 是 | aria-describedby/aria-invalid | 无 | 是 | READY |
| 10 | Checkbox | `components/checkbox.tsx` | 角色、用户、Playground | checked/indeterminate、disabled/error | 是 | 原生 checkbox + label | 无 | 是 | READY |
| 11 | Link | `components/link.tsx` | 错误页、首页、平台、Access 等 | variant、external、target/rel、children | 是 | 原生 a；外链 rel | 页面同时大量使用 React Router `Link`，两套导航链接并存 | 条件性 | READY |
| 12 | Icon | `components/icon.tsx` | 23+ 文件 | icon、size、label、strokeWidth、style | 是 | 装饰默认 aria-hidden | 45 个文件直接 import lucide，未强制走 Icon | 是（需规范） | READY |
| 13 | Spinner | `components/spinner.tsx` | Router loading、Auth/Permission guard、登录、Playground | size、label、showLabel | 是 | 有 label 时 role=status；reduced-motion | 无 | 是 | READY |
| 14 | Alert | `components/alert.tsx` | 登录、账号、平台配置、恢复 | tone、title、description、action | 是 | status/alert 语义 | 页面错误提示有 Alert/Toast/ErrorState 三种，需模式规范 | 是 | READY |
| 15 | StatusBadge | `components/status-badge.tsx` | Home、审计、任务、调度、健康、角色、权限、用户 | tone、withDot、children | 是 | 文字承载语义 | 无 | 是 | READY |
| 16 | ToastProvider / useToast | `components/toast.tsx` | 全应用 ToastProvider；各页 useToast | input(title/description/tone/duration)；viewport | 是 | role=status/alert、关闭按钮、自动消失 | 登记名为 `Toast`，与实际导出不符；无 hover/focus 暂停 | 是 | IMPROVE |
| 17 | Skeleton | `components/skeleton.tsx` | 17 文件 | variant、width、height、lines | 是 | 无业务语义；reduced-motion | 无 | 是 | READY |
| 18 | EmptyState | `components/empty-state.tsx` | 15 文件 | icon、title、description、action、size | 是 | 语义标题/说明 | 各页空状态文案不统一 | 是 | READY |
| 19 | ErrorState | `components/error-state.tsx` | 15 文件 | title、description、onRetry、retryLabel、requestId、action | 是 | 语义标题/重试 | 无全局 500 变体 | 是 | READY |

### 2.2 布局、数据与复合（20）

| # | 组件 | 文件 | 实际使用页面 | 主要 Props / 状态 | 主题 | 键盘/无障碍 | 重复/问题 | 资产 | 状态 |
|---|---|---|---|---|---|---|---|---|---|
| 20 | PageHeader | `components/page-header.tsx` | **无生产使用**（仅 index 导出） | eyebrow、title、description、actions | 是 | 语义标题 | 页面自写 h1/描述，PageHeader 孤儿 | 条件性 | IMPROVE |
| 21 | PageSection | `components/page-section.tsx` | Home、Access、平台审计/任务/调度/信息、角色/权限/用户 | title、description、action、children、id | 是 | h2 + aria-labelledby | 平台部分页面仍自写 panelHead | 是 | READY |
| 22 | Surface | `components/surface.tsx` | 18 文件 | variant(standard/feature/subtle/open/elevated)、className、children | 是 | 容器无角色 | 无 | 是 | READY |
| 23 | Metric | `components/metric.tsx` | 仅经 MetricCard；无页面直接使用 | label、icon、value、hint、tone、loading | 是 | 文本/加载 | 首页/平台自写指标，Metric 低采用 | 是 | IMPROVE |
| 24 | WorkspaceHero | `components/workspace-hero.tsx` | **无生产使用** | eyebrow、title、description、actions | 是 | 语义标题 | 首页使用自有 headline，未复用 | 条件性 | IMPROVE |
| 25 | Timeline / TimelineItem | `components/timeline.tsx` | **无生产使用** | children；tone 状态 | 是 | 列表语义 | 首页活动/日志未使用 | 条件性 | IMPROVE |
| 26 | DataTable | `components/data-table.tsx` | 用户/角色/权限/审计/任务/调度 | columns、rows、rowKey、selectedKey、onRowSelect、loading/empty | 是 | 表格语义、选中行 | 无 | 是 | READY |
| 27 | DataToolbar | `components/data-table.tsx` | 用户/角色/权限/审计/任务/调度 | children、actions | 是 | 容器 | 平台审计使用 details 原生筛选，未用 FilterGroup | 是 | READY |
| 28 | SearchInput | `components/search-input.tsx` | 用户/角色/权限 | value、onChange、onSubmit、label、placeholder、disabled | 是 | 搜索语义、清除 | 平台审计/任务仍用原生 input；无全局搜索 | 是 | IMPROVE |
| 29 | FilterGroup | `components/data-table.tsx` | **无生产使用** | label、children | 是 | group 标签 | 页面直接排列 select | 条件性 | IMPROVE |
| 30 | Pagination | `components/data-table.tsx` | 用户/角色/审计/任务/调度 | page、pageSize、total、onPageChange、onPageSizeChange、options | 是 | 页码/按钮 | 调度无分页（数据量小） | 是 | READY |
| 31 | RowActionMenu | `components/row-action-menu.tsx` | 用户/角色/审计/任务/调度 | label、actions(id/label/onSelect/disabled/tone) | 是 | trigger/menu 语义、Escape、初始 focus | 无 ArrowUp/Down/Home/End；与 UserMenu 重复 | 是 | IMPROVE |
| 32 | MetricCard | `components/metric-card.tsx` | 仅 Design Playground | label、value、hint、icon、variant(7)、loading | 是 | 文本/加载 | 首页/平台自写指标卡 | 是 | IMPROVE |
| 33 | Drawer | `components/drawer.tsx` | 调度编辑、角色/权限/用户抽屉 | open、onClose、title、description、children、footer、size | 是 | dialog/aria-modal、Escape、初始 focus/恢复、滚动锁定 | **无 Tab 焦点陷阱**；平台数据已改用固定 Inspector | 是 | IMPROVE |
| 34 | ConfirmDialog | `components/confirm-dialog.tsx` | 平台配置/任务/调度、角色/用户、账号 | open、title、description、confirm/cancel、tone、loading、onConfirm/onClose | 是 | alertdialog、Escape、初始 focus/恢复 | **无 Tab 焦点陷阱**；登录 HelpDialog 自写同类弹层 | 是 | IMPROVE |
| 35 | ManagementPage | `components/management-page.tsx` | **无生产使用** | title、description、actions、metrics、children | 是 | 标题 | Access 已改用统一工作区，组件遗留 | 条件性 | IMPROVE |
| 36 | MetricOverview | `components/metric-overview.tsx` | **无生产使用** | children | 是 | 容器 | Access/平台自写摘要栅格 | 条件性 | IMPROVE |
| 37 | SegmentedFilter | `components/segmented-filter.tsx` | 用户/角色/权限 | options、value/onChange | 是 | aria-pressed/键盘 | 平台 tabs 自写 NavLink | 是 | READY |
| 38 | RoleBadgeList | `components/role-badge-list.tsx` | 用户 | roles、max | 是 | title/aria 完整名称 | 仅用户列表 | 是 | READY |
| 39 | Avatar | `components/avatar.tsx` | 用户列表 | name、size | 是 | 字母头像 text | UserMenu 自写 avatar，重复 | 是 | READY |

## 3. 布局（5）

| 布局 | 文件 | 实际使用 | 状态 | 说明 |
|---|---|---|---|---|
| AuthLayout | `layouts/auth-layout/auth-layout.tsx` | 登录/恢复 | READY | 品牌叙事 + 表单双栏；响应式 |
| AppShell | `layouts/app-shell/app-shell.tsx` | `/app` 全部 | READY | Sidebar/TopBar/Breadcrumb/UserMenu/RecentVisits；移动遮罩 |
| ModuleTabs | `layouts/app-shell/module-tabs.tsx` | **仅 `tests/app-shell.test.tsx`** | DUPLICATE | 文档称生产模块页签；生产路由未用；System Console 自写顶部 tabs |
| ModuleLayout | `layouts/app-shell/module-layout.tsx` | **仅测试** | DUPLICATE | 与 ModuleTabs 同；实际页面直接 `Outlet`/自写布局 |
| SystemConsoleLayout | `modules/platform/system-console-layout.tsx` | `/app/platform/*` | READY | 顶部横向分类、权限过滤、CtrlK；已登记但非通用布局 |

## 4. 页面级复合组件（未进入公共清单）

| 组件/模式 | 文件 | 使用 | 复用判断 | 状态 |
|---|---|---|---|---|
| Home HealthCard（健康环） | `modules/home/health-card.tsx` | 首页 | 与平台 ServiceRing 重复，可抽 HealthRing | DUPLICATE |
| Home OverviewCard / FallbackMetrics | `modules/home/overview-card.tsx` | 首页 | 指标卡与公共 Metric/MetricCard 分叉 | IMPROVE |
| Home ActivityCard | `modules/home/activity-card.tsx` | 首页 | 活动列表模式可复用 | IMPROVE |
| Home TaskActivityChart | `modules/home/task-activity-chart.tsx` | 首页 | 唯一真实趋势图；无 Chart Token/组件 | IMPROVE |
| Home QuickAccess | `modules/home/quick-access.tsx` | 首页 | 入口卡模式可复用 | READY |
| Access Inspector / 用户/角色/权限详情 | `modules/access/access-workspace-page.tsx`、`access-inspector.module.css` | 用户与权限 | 页面私有；平台数据 Inspector 另一种实现 | DUPLICATE/IMPROVE |
| Account sections（资料/安全/偏好/会话/权限） | `modules/account/account-settings-page.tsx` | 个人设置 | 页面私有；权限分布条可抽 | IMPROVE |
| Platform ServiceRing/health strip/metrics | `modules/platform/health-page.tsx` | 运行状态 | 与首页健康环/指标卡重复 | DUPLICATE |
| Platform Audit/Task/Schedule Inspector | `modules/platform/{audit,tasks,schedule}-page.tsx` | 系统设置 | 固定 Inspector 已统一三页，仍与 Access Inspector 分叉 | IMPROVE |
| Login OrbitVisual | `pages/login-page/orbit-visual.tsx` | 登录 | 品牌叙事一次性资产 | READY |
| Login HelpDialog | `pages/login-page/help-dialog.tsx` | 登录 | 自写 dialog/focus/Escape；与 ConfirmDialog 重复 | DUPLICATE/IMPROVE |
| Design Playground | `pages/design-playground/design-playground-page.tsx` | 仅 dev | 组件样例，非正式 Design Lab | IMPROVE |

## 5. 缺失的公共能力

| 能力 | 现状 | 影响 | 状态 |
|---|---|---|---|
| Select / Combobox | 页面使用原生 `<select>`；无统一外观/键盘/选项组件 | 筛选器视觉/交互不一致 | MISSING |
| Tooltip | 仅侧栏折叠 CSS `::after` | 无法复用、无 hover/focus 语义 | MISSING |
| Popover | 用户菜单、行菜单各自实现 | 重复定位/外部点击/Escape | MISSING |
| Generic Modal/Dialog | ConfirmDialog 专用；HelpDialog 自写 | 弹层能力不可复用 | MISSING |
| Focus trap 工具 | Drawer/Confirm/菜单各自不完整 | 键盘/读屏风险 | MISSING |
| Shortcut Provider | 4 个页面各自 document keydown | CtrlK 行为重复/冲突 | MISSING |
| Chart primitives / chart tokens | 首页自绘 SVG；健康环自绘 | 图表视觉与无障碍不一致 | MISSING |
| LogViewer | 审计 `<pre>`、任务 attempts 列表 | 日志展示模式不可复用 | MISSING |
| Route transition/loading | 仅 `/design` lazy；应用页面同步 | 路由切换无统一反馈 | MISSING |
| Global offline/session banner | 无 | 网络/过期状态分散 | MISSING |

## 6. 重复实现清单

| 重复主题 | 实现 A | 实现 B | 建议 |
|---|---|---|---|
| 健康环 | Home `health-card.tsx` | Platform `health-page.tsx` | 抽 `HealthRing`/`StatusRing`，保留语义输入 |
| 指标卡 | Home `overview-card.tsx`、Platform `.metric` | `Metric`/`MetricCard` | 选一套公共 API，页面迁移 |
| 菜单弹层 | `UserMenu` | `RowActionMenu` | 抽 popover/menu 基础件 + 键盘模型 |
| 对话框 | `ConfirmDialog` | `HelpDialog` | 抽 `Modal`/`Dialog`，Confirm 组合 |
| 详情呈现 | Access Inspector、Platform fixed Inspector、Schedule Drawer | — | 统一 Inspector/Drawer 选择规范 |
| 搜索 | `SearchInput` | Platform raw input、审计 filter input | 统一 SearchInput + 可配置筛选组合 |
| 快捷键 | Home/Account/Access/System 的 CtrlK | — | 全局 ShortcutProvider |
| 页面头部 | PageHeader（孤儿） | 各页自写 h1/页头 | 选 PageHeader 并迁移或删除 |
| 主题预览颜色 | tokens | account thumbnails 11 个硬编码 | `--vx-theme-preview-*` 或明确例外 |

## 7. 资产建议

- 保留并强化：Theme/ThemeToggle、BrandMark、CommandPalette、Button/Input/Password/FormField/Checkbox/Label/Link/Icon、Spinner/Alert/StatusBadge/Toast/Skeleton/EmptyState/ErrorState、Surface/PageSection、DataTable/DataToolbar/SearchInput/Pagination/SegmentedFilter/RoleBadgeList/Avatar。
- 先治理再采用：Drawer/ConfirmDialog（焦点陷阱）、RowActionMenu（方向键）、Toast（命名/暂停）、SearchInput（平台迁移）。
- 决策孤儿：PageHeader、WorkspaceHero、Timeline、FilterGroup、ManagementPage、MetricOverview、MetricCard、Metric；要么在 07.3/07.4 迁移页面采用，要么登记为保留策略/删除，禁止继续“文档有、页面无”。
- 新公共件优先级：FocusTrap、Select/Combobox、Tooltip、Popover/Menu、Chart primitives、LogViewer、ShortcutProvider、GlobalState。

## 8. 证据

- `apps/frontend/src/design-system/index.ts` 导出清单。
- `docs/design/frontend-v2-components.json` 39/5 登记。
- 实际 import 扫描：PageHeader/WorkspaceHero/Timeline/FilterGroup/ManagementPage/MetricOverview 无生产页面使用；MetricCard 仅 Playground。
- `apps/frontend/tests/app-shell.test.tsx` 使用 ModuleLayout；生产 `src/app/router.tsx` 未引用。
- `apps/frontend/tests/*` 中组件测试覆盖见各组件行。
