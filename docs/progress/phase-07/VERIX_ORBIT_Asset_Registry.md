# VERIX ORBIT Asset Registry

日期：2026-12-08
来源：`docs/design/frontend-v2-components.json` 与真实 import/使用扫描。
状态：Accepted = 已进入生产页面；Proposed = 已登记但未进入生产；Deprecated = 重复/待淘汰。

| 资产 | 导出 | 类型 | 路径 | 使用/用途 | 测试 | 成熟度 |
|---|---|---|---|---|---|---|
| ThemeProvider | `ThemeProvider` | foundation | `apps/frontend/src/design-system/theme.tsx` | 应用根节点提供深色/浅色/跟随系统主题、预览与持久化；首屏前恢复，系统模式监听 prefers-color-scheme。 | apps/frontend/tests/theme.test.tsx | Accepted |
| ThemeToggle | `ThemeToggle` | foundation | `apps/frontend/src/design-system/theme-toggle.tsx` | 顶部栏或设置区域的主题切换按钮，带中文可访问名称。 | apps/frontend/tests/theme.test.tsx | Accepted |
| BrandMark | `BrandMark` | foundation | `apps/frontend/src/design-system/components/brand-mark.tsx` | 认证顶栏与品牌区的 VERIX 标识；与文字标识并排时保持装饰性，单独使用时提供可访问名称。 | apps/frontend/tests/brand-mark.test.tsx | Accepted |
| CommandPalette | `CommandPalette` | control | `apps/frontend/src/design-system/components/command-palette.tsx` | 首页及后续工作区的本地命令面板；只索引调用方传入的已授权入口，支持 Ctrl/⌘K、方向键、Enter、Escape 与焦点归还。 | apps/frontend/tests/command-palette.test.tsx | Accepted |
| Button | `Button` | control | `apps/frontend/src/design-system/components/button.tsx` | 主要、次要、幽灵和危险操作的统一按钮，支持图标与加载态。 | apps/frontend/tests/form-controls.test.tsx | Accepted |
| Input | `Input` | control | `apps/frontend/src/design-system/components/input.tsx` | 文本输入基础控件，可加前置图标或尾部插槽。 | apps/frontend/tests/form-controls.test.tsx | Accepted |
| PasswordInput | `PasswordInput` | control | `apps/frontend/src/design-system/components/password-input.tsx` | 带显示/隐藏按钮的密码输入，使用可访问的切换按钮。 | apps/frontend/tests/form-controls.test.tsx | Accepted |
| Label | `Label` | control | `apps/frontend/src/design-system/components/label.tsx` | 表单标签，支持必填标记和可选提示。 | apps/frontend/tests/form-controls.test.tsx | Proposed |
| FormField | `FormField` | control | `apps/frontend/src/design-system/components/form-field.tsx` | 组合标签、控件、提示和错误，并自动连接 aria-describedby/aria-invalid。 | apps/frontend/tests/form-controls.test.tsx | Accepted |
| Checkbox | `Checkbox` | control | `apps/frontend/src/design-system/components/checkbox.tsx` | 原生复选框语义，带标签、描述、错误和不确定状态。 | apps/frontend/tests/form-controls.test.tsx | Accepted |
| Link | `Link` | control | `apps/frontend/src/design-system/components/link.tsx` | 文本链接样式；外链自动补 target 与 rel。 | apps/frontend/tests/form-controls.test.tsx | Accepted |
| Icon | `Icon` | foundation | `apps/frontend/src/design-system/components/icon.tsx` | Lucide 图标的统一包装；装饰性图标默认对辅助技术隐藏。 | apps/frontend/tests/form-controls.test.tsx | Accepted |
| Spinner | `Spinner` | feedback | `apps/frontend/src/design-system/components/spinner.tsx` | 加载指示；有文案时暴露 status 角色，无文案时作为装饰元素。 | apps/frontend/tests/feedback.test.tsx | Accepted |
| Alert | `Alert` | feedback | `apps/frontend/src/design-system/components/alert.tsx` | 页面内联反馈，按语义使用 status 或 alert 角色。 | apps/frontend/tests/feedback.test.tsx | Accepted |
| StatusBadge | `StatusBadge` | feedback | `apps/frontend/src/design-system/components/status-badge.tsx` | 状态标签；文字承载语义，圆点仅辅助识别。 | apps/frontend/tests/feedback.test.tsx | Accepted |
| Toast | `ToastProvider` | feedback | `apps/frontend/src/design-system/components/toast.tsx` | 全局消息提示；危险/警告使用 alert，其余使用 status 角色。 | apps/frontend/tests/feedback.test.tsx | Proposed |
| Skeleton | `Skeleton` | feedback | `apps/frontend/src/design-system/components/skeleton.tsx` | 加载占位；只表达结构，不呈现业务数据。 | apps/frontend/tests/feedback.test.tsx | Accepted |
| EmptyState | `EmptyState` | feedback | `apps/frontend/src/design-system/components/empty-state.tsx` | 空数据说明，包含可选图标、说明和下一步操作。 | apps/frontend/tests/feedback.test.tsx | Accepted |
| ErrorState | `ErrorState` | feedback | `apps/frontend/src/design-system/components/error-state.tsx` | 可恢复异常展示，支持请求编号和重试操作。 | apps/frontend/tests/feedback.test.tsx | Accepted |
| PageHeader | `PageHeader` | layout | `apps/frontend/src/design-system/components/page-header.tsx` | 页面标题区，提供 eyebrow、标题、说明和操作位；用于 App Shell 内页面。 | apps/frontend/tests/page-layout.test.tsx | Proposed |
| PageSection | `PageSection` | layout | `apps/frontend/src/design-system/components/page-section.tsx` | 页面内容分区标题与操作位，自动关联 h2 与 aria-labelledby。 | apps/frontend/tests/page-layout.test.tsx | Accepted |
| Surface | `Surface` | layout | `apps/frontend/src/design-system/components/surface.tsx` | 五种容器体系：Standard（独立背景/弱边框/12px）、Feature（焦糖/16px）、Subtle（弱底/可选边框）、Open（透明无边框）、Elevated（提升层/浮层）。 | apps/frontend/tests/page-layout.test.tsx | Accepted |
| Metric | `Metric` | data | `apps/frontend/src/design-system/components/metric.tsx` | 轻量数据概览指标排版：小标签、36–40px 数值、可选说明和加载骨架。 | apps/frontend/tests/page-layout.test.tsx | Proposed |
| WorkspaceHero | `WorkspaceHero` | layout | `apps/frontend/src/design-system/components/workspace-hero.tsx` | 开放式品牌工作空间欢迎区：36px 主标题、eyebrow、说明和单一操作；不使用独立卡片外框。 | apps/frontend/tests/page-layout.test.tsx | Proposed |
| Timeline | `Timeline` | data | `apps/frontend/src/design-system/components/timeline.tsx` | 轻量时间线：1px 连接线、7px 状态节点、标题与元信息；用于工作动态等低密度历史。 | apps/frontend/tests/page-layout.test.tsx | Proposed |
| DataTable | `DataTable` | data | `apps/frontend/src/design-system/components/data-table.tsx` | 通用数据表：加载/空/选中行，支持行列对齐、固定列宽与行键；用户与权限工作区使用行选择联动右侧检查器。 | apps/frontend/tests/data-components.test.tsx, apps/frontend/tests/user-management.test.tsx | Accepted |
| DataToolbar | `DataToolbar` | data | `apps/frontend/src/design-system/components/data-table.tsx` | 管理页统一数据工具栏：搜索/筛选与刷新/操作。 | apps/frontend/tests/data-components.test.tsx, apps/frontend/tests/user-management.test.tsx | Accepted |
| SearchInput | `SearchInput` | data | `apps/frontend/src/design-system/components/search-input.tsx` | 带搜索图标、清除和提交的搜索输入。 | apps/frontend/tests/data-components.test.tsx, apps/frontend/tests/user-management.test.tsx | Proposed |
| FilterGroup | `FilterGroup` | data | `apps/frontend/src/design-system/components/data-table.tsx` | 带可访问分组标签的筛选控件容器。 | apps/frontend/tests/data-components.test.tsx, apps/frontend/tests/user-management.test.tsx | Proposed |
| Pagination | `Pagination` | data | `apps/frontend/src/design-system/components/data-table.tsx` | 分页范围、页码与每页条数控制。 | apps/frontend/tests/data-components.test.tsx, apps/frontend/tests/user-management.test.tsx | Accepted |
| RowActionMenu | `RowActionMenu` | control | `apps/frontend/src/design-system/components/row-action-menu.tsx` | 表格行操作菜单；支持键盘 Escape、外部点击和危险操作色。 | apps/frontend/tests/data-components.test.tsx, apps/frontend/tests/user-management.test.tsx | Accepted |
| MetricCard | `MetricCard` | data | `apps/frontend/src/design-system/components/metric-card.tsx` | 统一统计卡：语义背景、边框、图标容器与文字强调色；7 种变体。 | apps/frontend/tests/data-components.test.tsx, apps/frontend/tests/user-management.test.tsx | Proposed |
| Drawer | `Drawer` | layout | `apps/frontend/src/design-system/components/drawer.tsx` | 右侧抽屉：焦点管理、Escape、遮罩关闭、滚动锁定。 | apps/frontend/tests/data-components.test.tsx, apps/frontend/tests/user-management.test.tsx | Accepted |
| ConfirmDialog | `ConfirmDialog` | feedback | `apps/frontend/src/design-system/components/confirm-dialog.tsx` | 统一风险确认弹窗，支持危险色与异步确认。 | apps/frontend/tests/data-components.test.tsx, apps/frontend/tests/user-management.test.tsx | Accepted |
| ManagementPage | `ManagementPage` | layout | `apps/frontend/src/design-system/components/management-page.tsx` | 管理页统一骨架：模块下业务区标题/说明/主操作、MetricOverview 与数据工作区。 | apps/frontend/tests/data-components.test.tsx | Proposed |
| MetricOverview | `MetricOverview` | data | `apps/frontend/src/design-system/components/metric-overview.tsx` | 指标卡统一 3 列/响应式栅格。 | apps/frontend/tests/data-components.test.tsx | Proposed |
| SegmentedFilter | `SegmentedFilter` | data | `apps/frontend/src/design-system/components/segmented-filter.tsx` | 单值分段筛选；支持 aria-pressed 键盘操作。 | apps/frontend/tests/data-components.test.tsx | Accepted |
| RoleBadgeList | `RoleBadgeList` | data | `apps/frontend/src/design-system/components/role-badge-list.tsx` | 后端角色名称标签；多角色溢出显示 +N，title/aria 提供完整名称。 | apps/frontend/tests/user-management.test.tsx | Accepted |
| Avatar | `Avatar` | control | `apps/frontend/src/design-system/components/avatar.tsx` | 用户列表统一字母头像，圆形、主文字色、弱边界。 | apps/frontend/tests/data-components.test.tsx | Accepted |
| Tooltip | `Tooltip` | feedback | `apps/frontend/src/design-system/components/tooltip.tsx` | 轻量文本提示；侧栏折叠按钮等图标操作的 hover/focus 补充，不进入布局占位。 | apps/frontend/tests/tooltip.test.tsx | Accepted |
| StatusPage | `StatusPage` | feedback | `apps/frontend/src/design-system/components/status-page.tsx` | 全局状态页：403/404/500/offline 的统一语义、图标与恢复操作。 | apps/frontend/tests/status-page.test.tsx | Accepted |

## Layouts

| 资产 | 导出 | 路径 | 使用 | 测试 | 成熟度 |
|---|---|---|---|---|---|
| AuthLayout | `AuthLayout` | `apps/frontend/src/layouts/auth-layout/auth-layout.tsx` | 登录等认证页面使用的独立品牌/表单布局，不含业务导航；桌面 42/58，移动端单列；品牌区采用 Editorial 极简排版。 | apps/frontend/tests/login-page.test.tsx | Accepted |
| AppShell | `AppShell` | `apps/frontend/src/layouts/app-shell/app-shell.tsx` | 登录后模块化工程工作空间：12px 内嵌边距、216/68px 深焦糖侧栏、60px 顶栏+轻量分隔线、面包屑、用户菜单与可选上下文面板；开发工具不进入正式导航。 | apps/frontend/tests/app-shell.test.tsx | Accepted |
| ModuleTabs | `ModuleTabs` | `apps/frontend/src/layouts/app-shell/module-tabs.tsx` | 主工作区顶部模块页签；按 Navigation Registry 与权限生成，仅一个页面高亮。 | apps/frontend/tests/app-shell.test.tsx | Deprecated |
| ModuleLayout | `ModuleLayout` | `apps/frontend/src/layouts/app-shell/module-layout.tsx` | 模块页布局：ModuleTabs + 页面出口；模块页头由页面业务标题承载。 | apps/frontend/tests/app-shell.test.tsx | Deprecated |
| SystemConsoleLayout | `SystemConsoleLayout` | `apps/frontend/src/modules/platform/system-console-layout.tsx` | 系统设置统一工作区：单 h1、顶部横向分类、七类真实平台能力、默认运行状态、CtrlK 分类搜索；按权限过滤。 | apps/frontend/e2e/settings.spec.ts | Accepted |
