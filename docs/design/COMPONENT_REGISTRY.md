# VERIX Component Registry — V2.3

状态：Phase 05–06 Platform Settings 更新；以 [frontend-v2-components.json](frontend-v2-components.json) 为机器可读唯一清单，`pnpm --filter @verix/frontend components:check` 校验源码覆盖、导出与测试路径。

当前：**41 components / 5 layouts**（Phase 07.0 核对；ModuleTabs/ModuleLayout 当前仅测试使用）。

## Components

| ID | Export | 用途 |
|---|---|---|
| `core.theme-provider` | ThemeProvider | 主题状态 |
| `core.theme-toggle` | ThemeToggle | 深浅主题切换 |
| `core.icon` | Icon | Lucide 图标封装 |
| `control.button` | Button | 主/次/幽灵/危险操作 |
| `control.input` | Input | 单行输入 |
| `control.password-input` | PasswordInput | 密码显示/隐藏 |
| `control.checkbox` | Checkbox | 单选/复选 |
| `control.avatar` | Avatar | 统一字母头像 |
| `control.form-field` | FormField | 标签、错误、帮助 |
| `control.label` | Label | 表单标签 |
| `control.link` | Link | 文本链接 |
| `feedback.spinner` | Spinner | 加载指示 |
| `feedback.alert` | Alert | 内联状态 |
| `feedback.status-badge` | StatusBadge | 状态标签 |
| `feedback.toast` | ToastProvider/useToast | 全局通知 |
| `feedback.skeleton` | Skeleton | 加载占位 |
| `feedback.empty-state` | EmptyState | 空/权限状态（compact） |
| `feedback.error-state` | ErrorState | 异常/重试 |
| `layout.page-header` | PageHeader | 页面标题 |
| `layout.page-section` | PageSection | 内容分区 |
| `layout.surface` | Surface | 五种容器 |
| `data.metric` | Metric | 指标排版 |
| `layout.workspace-hero` | WorkspaceHero | 开放式欢迎 |
| `data.timeline` | Timeline/TimelineItem | 时间线 || `data.data-table` | DataTable | 用户/数据列表、加载与空状态 |
| `data.data-toolbar` | DataToolbar | 搜索、筛选、刷新与列表操作 |
| `data.search-input` | SearchInput | 搜索提交与清除 |
| `data.filter-group` | FilterGroup | 状态筛选分组 |
| `data.pagination` | Pagination | 服务端分页 |
| `control.row-action-menu` | RowActionMenu | 行内操作菜单 |
| `data.metric-card` | MetricCard | 7 种语义统计卡 |
| `layout.drawer` | Drawer | 新建/编辑/详情右侧抽屉 |
| `feedback.confirm-dialog` | ConfirmDialog | 风险操作确认 |
| `layout.management-page` | ManagementPage | 管理页统一骨架 |
| `data.metric-overview` | MetricOverview | 指标卡栅格 |
| `data.segmented-filter` | SegmentedFilter | 分段筛选 |
| `data.role-badge-list` | RoleBadgeList | 多角色标签与溢出 |


路由守卫 `RequireAuth` / `RequirePermission` 属于 `modules/auth`，不列入设计系统组件表。

## Layouts

| ID | Export | 用途 |
|---|---|---|
| `layout.app-shell` | AppShell | 侧栏、顶栏、面包屑、用户菜单、上下文面板 |
| `layout.auth` | AuthLayout | 登录/恢复页 Editorial 品牌布局 |
| `layout.module-layout` | ModuleLayout | 模块页布局与页面出口（当前仅测试使用） |
| `layout.module-tabs` | ModuleTabs | 模块内 Page Navigation（当前仅测试使用） |

Phase 05.1.1 已登记模块导航与管理页组件；Phase 07.0 核对发现 ModuleTabs/ModuleLayout 当前仅测试使用、ManagementPage 等当前无生产页面使用，登记保留、待 07.3/07.4 决策。
