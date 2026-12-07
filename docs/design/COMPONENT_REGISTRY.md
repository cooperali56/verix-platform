# VERIX Component Registry — V2.3

状态：Phase 04 固化；以 [frontend-v2-components.json](frontend-v2-components.json) 为机器可读唯一清单，`pnpm --filter @verix/frontend components:check` 校验源码覆盖、导出与测试路径。

当前：**23 components / 2 layouts**。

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
| `data.timeline` | Timeline/TimelineItem | 时间线 |

路由守卫 `RequireAuth` / `RequirePermission` 属于 `modules/auth`，不列入设计系统组件表。

## Layouts

| ID | Export | 用途 |
|---|---|---|
| `layout.app-shell` | AppShell | 侧栏、顶栏、面包屑、用户菜单、上下文面板 |
| `layout.auth` | AuthLayout | 登录/恢复页 Editorial 品牌布局 |

Phase 05.1 新增 `DataTable`、`Drawer`、`ConfirmDialog` 等组件后，继续在此登记并保持 JSON、测试、文档同步。
