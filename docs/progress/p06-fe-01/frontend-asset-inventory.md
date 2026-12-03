# 前端资产完整盘点

调查基线 `dev` / `fd6c543`，日期 2026-12-02。机器可读逐项字段见同目录 `frontend-asset-manifest.json`。以下资产均在当前源码找到；未实现能力单列，不进入已实现统计。

## 统计口径

- 共享组件按 `src/components/ui` 的生产 TSX 文件与组件族登记，Dialog 等组合导出算一族。18 个文件对应 18 族。
- 业务组件按 `src/features` 中具名 React 函数登记 65 项，再计入 `createLink` 生成的 SidebarAnchor 1 项，共 66 项。包含页面组件、私有子组件和跨模块公开的业务组件，详见 `kind` 与 `reusability` 字段。
- 页面范例 16 项与组件可能指向相同源码，用于不同检索维度，不能与组件数相加宣称为“独立组件”。布局 8、动效 8、交互模式 7、Token 组 7、规范入口 8 均按可定位的实现或文档单列。
- Storybook Story 文件、第三方库理论可用组件和未实现设计不计入已实现组件数。第三方基础仅记录 VERIX 实际导入与封装的 Radix、cmdk、Lucide、Sonner、tw-animate-css。

| 分类 | 数量 | 状态 |
|---|---:|---|
| 共享组件族 | 18 | 已实现或已有文档 |
| 业务模块具名组件 | 66 | 已实现或已有文档 |
| 页面范例 | 16 | 已实现或已有文档 |
| 布局资产 | 8 | 已实现或已有文档 |
| 动效资产 | 8 | 已实现或已有文档 |
| 交互模式 | 7 | 已实现或已有文档 |
| Token 组 | 7 | 已实现或已有文档 |
| 规范入口 | 8 | 已实现或已有文档 |

## 第三方基础与共享组件

| 实际外部依赖 | 当前版本 | VERIX 中实际用途 |
|---|---|---|
| `radix-ui` | 1.8.1 | Dialog、DropdownMenu、Toggle、Tabs 等现有 VERIX wrapper 的原语 |
| `cmdk` | 1.1.1 | Command wrapper 的基础 |
| `lucide-react` | 1.84.0 | 页面与控件图标 |
| `sonner` | 2.0.8 | 操作通知 |
| `tw-animate-css` | 1.4.0 | 浮层状态动画工具类 |

依赖版本来自 `apps/frontend/package.json`。第三方原语由 `components/ui` 统一拥有，业务页面引用 VERIX 包装或组合。清单中的“第三方来源”描述实现起点，不重复计数上游理论组件。

| Asset ID | 组件族 | 分类 / 来源 | 源码 | 当前调用与建议 |
|---|---|---|---|---|
| `component.shared.alert` | Alert | feedback / Radix/shadcn-style VERIX wrapper | `components/ui/alert.tsx` | shared；保留现有共享实现 |
| `component.shared.button` | Button | control / shadcn-style VERIX wrapper | `components/ui/button.tsx` | accounts, apps/frontend/src/app/error-boundary.tsx, apps/frontend/src/routes/__root.tsx, audit, auth, configuration, gallery, projects, roles, shared, system, tasks, workbench；保留现有共享实现 |
| `component.shared.command` | Command | navigation / cmdk VERIX wrapper | `components/ui/command.tsx` | workbench；保留现有共享实现 |
| `component.shared.data-table` | DataTable | data_display / VERIX shared composition | `components/ui/data-table.tsx` | accounts, audit, projects, tasks；保留；规范其边界，等稳定重复需求再考虑查询工具栏 |
| `component.shared.dialog` | Dialog | overlay / Radix/shadcn-style VERIX wrapper | `components/ui/dialog.tsx` | accounts, audit, configuration, projects, roles, shared, tasks, workbench；保留；动效审计后再决定是否收敛时长 |
| `component.shared.diff-editor` | DiffEditor | data_display / VERIX shared composition | `components/ui/diff-editor.tsx` | audit；保留现有共享实现 |
| `component.shared.dropdown-menu` | DropdownMenu | navigation / Radix/shadcn-style VERIX wrapper | `components/ui/dropdown-menu.tsx` | shared；保留现有共享实现 |
| `component.shared.empty` | Empty | feedback / shadcn-style VERIX wrapper | `components/ui/empty.tsx` | shared；保留现有共享实现 |
| `component.shared.entity-id` | BusinessNumber / TechnicalID | data_display / VERIX shared composition | `components/ui/entity-id.tsx` | accounts, projects, roles, tasks；保留现有共享实现 |
| `component.shared.feedback` | LoadingState / EmptyState / ErrorState | feedback / VERIX shared composition | `components/ui/feedback.tsx` | accounts, apps/frontend/src/app/error-boundary.tsx, apps/frontend/src/routes/__root.tsx, audit, auth, configuration, gallery, projects, roles, system, tasks；保留并明确页面错误、字段错误和 toast 的使用场景 |
| `component.shared.language-menu` | LanguageMenu | navigation / VERIX shared composition | `components/ui/language-menu.tsx` | accounts, auth, workbench；保留现有共享实现 |
| `component.shared.localization-preview` | LocalizationPreview | data_display / VERIX shared composition | `components/ui/localization-preview.tsx` | gallery；保留为演示资产，不作为业务控件推广 |
| `component.shared.skeleton` | Skeleton | feedback / shadcn-style VERIX wrapper | `components/ui/skeleton.tsx` | shared；保留现有共享实现 |
| `component.shared.tabs` | Tabs | navigation / Radix VERIX wrapper | `components/ui/tabs.tsx` | workbench；保留现有共享实现 |
| `component.shared.theme-menu` | ThemeMenu | navigation / VERIX shared composition | `components/ui/theme-menu.tsx` | accounts, auth, workbench；保留现有共享实现 |
| `component.shared.toggle` | Toggle | control / Radix/shadcn-style VERIX wrapper | `components/ui/toggle.tsx` | gallery, settings, shared；保留现有共享实现 |
| `component.shared.toggle-group` | ToggleGroup | control / Radix/shadcn-style VERIX wrapper | `components/ui/toggle-group.tsx` | gallery, settings；保留现有共享实现 |
| `component.shared.verix-mark` | VerixMark | branding / VERIX shared component | `components/ui/verix-mark.tsx` | auth, workbench；保留现有共享实现 |

每一项的 Props、Events、具体消费文件、测试证据、问题与状态在 manifest 的 `components[]` 中逐项记录。`feedback` 有直接 Vitest；共享 Story 只有 `feedback.stories.tsx` 与 `list-management.stories.tsx`，后者组合 Button、Dialog、DataTable 与反馈。`tests/ui-governance.test.ts` 只检查目录与静态规则，不代表所有组件行为均有单测。

## 业务模块组件

业务组件保留在所属 feature。`SystemHealth` 被系统监控、工作台和配置复用；`Preferences` 被设置页与个人中心复用；`MemberEditor` 跨角色和用户模块公开。其余多数是页面或模块内部组合。`Field`、`FormError`、`AccountForm` 在账号领域内复用，抽取到 Shared 之前需要先验证其他模块的相同表单约束。

| Asset ID | 名称 | 分类 | 源码位置 | 复用范围 / 建议 |
|---|---|---|---|---|
| `component.feature.accounts.field` | Field | form | `features/accounts/fields.tsx:8` | within_module；保留所属模块；出现稳定跨模块复用需求时评估提取 |
| `component.feature.accounts.form-error` | FormError | form | `features/accounts/fields.tsx:20` | within_module；保留所属模块；出现稳定跨模块复用需求时评估提取 |
| `component.feature.accounts.account-form` | AccountForm | form | `features/accounts/fields.tsx:41` | within_module；保留所属模块；出现稳定跨模块复用需求时评估提取 |
| `component.feature.accounts.login-history` | LoginHistory | data_display | `features/accounts/profile-page.tsx:23` | cross_module_via_public_api；保留所属模块实现 |
| `component.feature.accounts.password-fields` | PasswordFields | form | `features/accounts/profile-page.tsx:58` | cross_module_via_public_api；保留所属模块实现 |
| `component.feature.accounts.active-sessions` | ActiveSessions | business_component | `features/accounts/profile-page.tsx:106` | within_module；保留所属模块实现 |
| `component.feature.accounts.profile-page` | ProfilePage | page | `features/accounts/profile-page.tsx:185` | page；保留所属模块实现 |
| `component.feature.accounts.recovery-page` | RecoveryPage | page | `features/accounts/recovery-page.tsx:15` | page；保留所属模块实现 |
| `component.feature.accounts.account-inputs` | AccountInputs | form | `features/accounts/users-page.tsx:32` | within_module；保留所属模块实现 |
| `component.feature.accounts.credential` | Credential | data_display | `features/accounts/users-page.tsx:56` | within_module；保留所属模块实现 |
| `component.feature.accounts.new-user` | NewUser | form | `features/accounts/users-page.tsx:80` | within_module；保留所属模块实现 |
| `component.feature.accounts.user-detail` | UserDetail | data_display | `features/accounts/users-page.tsx:126` | within_module；保留所属模块实现 |
| `component.feature.accounts.users-page` | UsersPage | page | `features/accounts/users-page.tsx:222` | page；保留所属模块实现 |
| `component.feature.audit.result` | Result | data_display | `features/audit/index.tsx:52` | within_module；保留所属模块实现 |
| `component.feature.audit.details` | Details | data_display | `features/audit/index.tsx:68` | within_module；保留所属模块实现 |
| `component.feature.audit.event-filters` | EventFilters | data_display | `features/audit/index.tsx:126` | within_module；保留所属模块；出现稳定跨模块复用需求时评估提取 |
| `component.feature.audit.audit-center` | AuditCenter | business_component | `features/audit/index.tsx:259` | within_module；保留所属模块实现 |
| `component.feature.audit.audit-page` | AuditPage | page | `features/audit/index.tsx:459` | page；保留所属模块实现 |
| `component.feature.auth.access-denied` | AccessDenied | feedback | `features/auth/access-denied.tsx:6` | within_module；保留所属模块实现 |
| `component.feature.auth.login-page` | LoginPage | page | `features/auth/login-page.tsx:14` | page；保留所属模块实现 |
| `component.feature.auth.sign-out-button` | SignOutButton | business_component | `features/auth/sign-out-button.tsx:10` | within_module；保留所属模块实现 |
| `component.feature.configuration.setting-field` | SettingField | form | `features/configuration/index.tsx:48` | within_module；保留所属模块实现 |
| `component.feature.configuration.configuration-editor` | ConfigurationEditor | layout | `features/configuration/index.tsx:108` | within_module；保留所属模块实现 |
| `component.feature.configuration.status-panel` | StatusPanel | data_display | `features/configuration/index.tsx:366` | within_module；保留所属模块实现 |
| `component.feature.configuration.authorized-configuration` | AuthorizedConfiguration | business_component | `features/configuration/index.tsx:405` | within_module；保留所属模块实现 |
| `component.feature.configuration.configuration-page` | ConfigurationPage | page | `features/configuration/index.tsx:437` | page；保留所属模块实现 |
| `component.feature.gallery.component-gallery` | ComponentGallery | page | `features/gallery/index.tsx:18` | page；保留所属模块实现 |
| `component.feature.projects.projects-page` | ProjectsPage | page | `features/projects/list.tsx:24` | page；保留所属模块实现 |
| `component.feature.projects.project-list` | ProjectList | data_display | `features/projects/list.tsx:33` | within_module；保留所属模块实现 |
| `component.feature.projects.create-project` | CreateProject | form | `features/projects/list.tsx:122` | within_module；保留所属模块实现 |
| `component.feature.projects.project-scope` | ProjectScope | layout | `features/projects/scope.tsx:38` | within_module；保留所属模块实现 |
| `component.feature.projects.missing-project` | MissingProject | feedback | `features/projects/scope.tsx:44` | within_module；保留所属模块实现 |
| `component.feature.projects.active-project` | ActiveProject | layout | `features/projects/scope.tsx:57` | within_module；保留所属模块实现 |
| `component.feature.projects.project-switcher` | ProjectSwitcher | navigation | `features/projects/scope.tsx:98` | within_module；保留所属模块实现 |
| `component.feature.projects.project-overview` | ProjectOverview | page | `features/projects/scope.tsx:141` | page；保留所属模块实现 |
| `component.feature.roles.permission-matrix` | PermissionMatrix | data_display | `features/roles/index.tsx:18` | within_module；保留所属模块；出现稳定跨模块复用需求时评估提取 |
| `component.feature.roles.catalog` | Catalog | data_display | `features/roles/index.tsx:101` | within_module；保留所属模块实现 |
| `component.feature.roles.roles-page` | RolesPage | page | `features/roles/index.tsx:249` | page；保留所属模块实现 |
| `component.feature.roles.member-editor` | MemberEditor | form | `features/roles/member-assignment.tsx:15` | cross_module_via_public_api；保留所属模块实现 |
| `component.feature.roles.member-assignment` | MemberAssignment | form | `features/roles/member-assignment.tsx:85` | within_module；保留所属模块实现 |
| `component.feature.roles.role-dialog` | RoleDialog | form | `features/roles/role-dialog.tsx:23` | within_module；保留所属模块实现 |
| `component.feature.settings.preferences` | Preferences | data_display | `features/settings/index.tsx:11` | cross_module_via_public_api；保留所属模块实现 |
| `component.feature.settings.settings-page` | SettingsPage | page | `features/settings/index.tsx:107` | page；保留所属模块实现 |
| `component.feature.system.system-health` | SystemHealth | data_display | `features/system/index.tsx:14` | cross_module_via_public_api；保留所属模块实现 |
| `component.feature.system.system-monitoring-page` | SystemMonitoringPage | page | `features/system/index.tsx:117` | page；保留所属模块实现 |
| `component.feature.tasks.task-details` | TaskDetails | data_display | `features/tasks/details.tsx:21` | within_module；保留所属模块实现 |
| `component.feature.tasks.execution` | Execution | data_display | `features/tasks/details.tsx:53` | within_module；保留所属模块实现 |
| `component.feature.tasks.task-error-message` | TaskErrorMessage | feedback | `features/tasks/details.tsx:207` | within_module；保留所属模块实现 |
| `component.feature.tasks.submit-task` | SubmitTask | form | `features/tasks/dialogs.tsx:18` | within_module；保留所属模块实现 |
| `component.feature.tasks.edit-schedule` | EditSchedule | form | `features/tasks/dialogs.tsx:86` | within_module；保留所属模块实现 |
| `component.feature.tasks.task-center` | TaskCenter | business_component | `features/tasks/index.tsx:75` | within_module；保留所属模块实现 |
| `component.feature.tasks.tasks` | Tasks | layout | `features/tasks/index.tsx:162` | within_module；保留所属模块实现 |
| `component.feature.tasks.schedules` | Schedules | layout | `features/tasks/index.tsx:359` | within_module；保留所属模块实现 |
| `component.feature.tasks.task-page` | TaskPage | page | `features/tasks/index.tsx:430` | page；保留所属模块实现 |
| `component.feature.tasks.service-overview` | ServiceOverview | data_display | `features/tasks/overview.tsx:13` | within_module；保留所属模块实现 |
| `component.feature.tasks.task-state` | TaskState | data_display | `features/tasks/presentation.tsx:46` | within_module；保留所属模块实现 |
| `component.feature.tasks.task-progress` | TaskProgress | data_display | `features/tasks/presentation.tsx:62` | within_module；保留所属模块；出现稳定跨模块复用需求时评估提取 |
| `component.feature.tasks.task-error` | TaskError | feedback | `features/tasks/presentation.tsx:82` | within_module；保留所属模块实现 |
| `component.feature.workbench.command-palette` | CommandPalette | navigation | `features/workbench/command-palette.tsx:24` | within_module；保留所属模块实现 |
| `component.feature.workbench.overview-page` | OverviewPage | page | `features/workbench/overview.tsx:14` | page；保留所属模块实现 |
| `component.feature.workbench.platform-page-tabs` | PlatformPageTabs | navigation | `features/workbench/platform-page-tabs.tsx:49` | within_module；保留所属模块实现 |
| `component.feature.workbench.copilot-notice` | CopilotNotice | layout | `features/workbench/shell.tsx:40` | within_module；保留所属模块实现 |
| `component.feature.workbench.workbench-shell` | WorkbenchShell | layout | `features/workbench/shell.tsx:57` | within_module；保留所属模块实现 |
| `component.feature.workbench.navigation-section` | NavigationSection | navigation | `features/workbench/shell.tsx:365` | within_module；保留所属模块实现 |
| `component.feature.workbench.sidebar-link` | SidebarLink | navigation | `features/workbench/shell.tsx:431` | within_module；保留所属模块实现 |
| `component.feature.workbench.sidebar-anchor` | SidebarAnchor | navigation | `features/workbench/shell.tsx:419` | within_module；保留所属模块实现 |

## 布局资产

Application Shell、导航、面包屑和可调 Copilot 由 `features/workbench/shell.tsx` 共享。列表页常用 `.page`、标题、筛选区及 DataTable；配置、角色、项目上下文有专用布局。Modal 使用 Dialog；生产组件目录未发现 Drawer/Sheet。

| Asset ID | 路径 | 实际用途 |
|---|---|---|
| `layout.application-shell` | `apps/frontend/src/features/workbench/shell.tsx` | 共享侧栏、工具栏、面包屑、主面板、Copilot |
| `layout.platform-tabs` | `apps/frontend/src/features/workbench/platform-page-tabs.tsx` | 身份与运维 URL 驱动 Tab |
| `layout.page-container` | `apps/frontend/src/design-system/styles.css` | 全局 .page 72rem 居中容器 |
| `layout.data-table-scroll` | `apps/frontend/src/components/ui/data-table.tsx` | 命名横向滚动区域 |
| `layout.role-matrix` | `apps/frontend/src/features/roles/index.tsx` | 角色矩阵专用横向滚动 |
| `layout.configuration-split` | `apps/frontend/src/features/configuration/index.tsx` | 配置目录与编辑区双栏 |
| `layout.project-scope` | `apps/frontend/src/features/projects/scope.tsx` | 项目父级上下文与切换 |
| `layout.responsive-account-grid` | `apps/frontend/src/design-system/styles.css` | 账号资料区容器查询双栏 |

## 动效资产

目前通过 CSS 与 `tw-animate-css` 实现浮层、hover、focus、加载和状态反馈。仅有 `--motion-fast:140ms` 显式时长 Token；Dialog 使用 `duration-200`。未发现独立的 Motion 运行库或页面过渡。

| Asset ID | 路径 | 实际效果 |
|---|---|---|
| `motion.dialog-enter-exit` | `apps/frontend/src/components/ui/dialog.tsx` | tw-animate-css 淡入与缩放，200ms |
| `motion.dropdown-enter-exit` | `apps/frontend/src/components/ui/dropdown-menu.tsx` | 淡入、缩放、方向滑入 |
| `motion.button-focus-hover` | `apps/frontend/src/components/ui/button.tsx` | 颜色与阴影过渡、hover 与 focus |
| `motion.tool-row-hover` | `apps/frontend/src/design-system/styles.css` | 背景色 140ms 过渡 |
| `motion.loading-spin` | `apps/frontend/src/components/ui/feedback.tsx` | LoaderCircle animate-spin |
| `motion.skeleton-pulse` | `apps/frontend/src/components/ui/skeleton.tsx` | animate-pulse |
| `motion.task-progress` | `apps/frontend/src/features/tasks/presentation.tsx` | 原生 progress 状态展示 |
| `motion.reduced-motion` | `apps/frontend/src/design-system/styles.css` | prefers-reduced-motion 全局缩短动画 |

## 交互模式

| Asset ID | 路径 | 当前模式 |
|---|---|---|
| `pattern.crud-dialog` | `apps/frontend/src/features/accounts/users-page.tsx` | Dialog 中新建与详情 |
| `pattern.search-filter-pagination` | `apps/frontend/src/features/audit/index.tsx` | 本地筛选和分页 |
| `pattern.url-pagination` | `apps/frontend/src/features/tasks/index.tsx` | URL 中的页码和维护视图 |
| `pattern.permission-guard` | `apps/frontend/src/features/auth/access-denied.tsx` | 权限拒绝状态 |
| `pattern.async-task` | `apps/frontend/src/features/tasks/index.tsx` | 任务状态与异步刷新 |
| `pattern.form-validation` | `apps/frontend/src/features/accounts/fields.tsx` | 标签、关联错误和账号表单 |
| `pattern.feedback` | `apps/frontend/src/components/ui/feedback.tsx` | 加载、空和错误状态 |

## 页面范例

下表列出用户要求的 11 个入口及额外实际存在的 5 个入口。页面结构和交互取自生产 feature。权限矩阵与系统维护与其父路由共享页面源码，通过片段或查询参数区分。

| Asset ID | URL | 源码 | 布局与交互 |
|---|---|---|---|
| `page.login` | `/login` | `apps/frontend/src/features/auth/login-page.tsx` | 独立登录布局；账号表单、主题与语言；登录/异常 |
| `page.workbench` | `/` | `apps/frontend/src/features/workbench/overview.tsx` | Application Shell；快捷入口、SystemHealth；状态刷新 |
| `page.users` | `/users` | `apps/frontend/src/features/accounts/users-page.tsx` | 列表；筛选、分页、新建与详情 Dialog |
| `page.roles` | `/roles` | `apps/frontend/src/features/roles/index.tsx` | 角色目录；新增/编辑、成员分配 |
| `page.permission-matrix` | `/roles#permission-matrix` | `apps/frontend/src/features/roles/index.tsx` | 可横滚矩阵；角色权限只读查看 |
| `page.system-monitoring` | `/system-monitoring` | `apps/frontend/src/features/system/index.tsx` | 监控概览；SSE 与手动刷新 |
| `page.tasks` | `/tasks` | `apps/frontend/src/features/tasks/index.tsx` | 任务列表；URL 分页、状态筛选、详情与进度 |
| `page.maintenance` | `/tasks?view=schedules` | `apps/frontend/src/features/tasks/index.tsx` | 计划任务表；新增、编辑、停启 |
| `page.audit` | `/audit` | `apps/frontend/src/features/audit/index.tsx` | 审计列表；分类、筛选、分页、详情、导出 |
| `page.system-settings` | `/system-settings` | `apps/frontend/src/features/configuration/index.tsx` | 双栏配置；保存、冲突和状态反馈 |
| `page.profile` | `/profile` | `apps/frontend/src/features/accounts/profile-page.tsx` | 资料与偏好；改密、会话与登录历史 |
| `page.recover` | `/recover` | `apps/frontend/src/features/accounts/recovery-page.tsx` | 账号恢复表单 |
| `page.settings` | `/settings` | `apps/frontend/src/features/settings/index.tsx` | 工作台偏好设置 |
| `page.components` | `/components` | `apps/frontend/src/features/gallery/index.tsx` | 已有组件与 Token 简单展示 |
| `page.projects` | `/projects` | `apps/frontend/src/features/projects/list.tsx` | 项目列表与创建 |
| `page.project-overview` | `/projects/$projectId` | `apps/frontend/src/features/projects/scope.tsx` | 项目上下文与概览 |

页面范例的复用价值取决于功能场景。用户、任务、审计可作为管理列表的参考；角色矩阵适合高密度表格；配置与项目作用域用于专用双栏或上下文布局；登录和个人中心用于身份流程。页面源码和说明应直接链接，不复制业务组件到资产门户。

## 设计语言和规范入口

| Asset ID | 名称 | 来源 |
|---|---|---|
| `token.colors` | 主题与语义颜色 | `apps/frontend/src/design-system/styles.css` |
| `token.typography` | 字体与标题字号 | `apps/frontend/src/design-system/styles.css` |
| `token.spacing` | 布局间距与密度 | `apps/frontend/src/design-system/styles.css` |
| `token.shape` | 圆角、边框与阴影 | `apps/frontend/src/design-system/styles.css` |
| `token.breakpoint` | 工作台断点与容器查询 | `apps/frontend/src/design-system/styles.css` |
| `token.layer` | Overlay 与跳转链接层级 | `apps/frontend/src/design-system/styles.css` |
| `token.motion-fast` | 快速过渡时长 | `apps/frontend/src/design-system/styles.css` |
| `guideline.frontend` | 前端工程规范 | `docs/standards/04-FRONTEND-STANDARD.md` |
| `guideline.design` | 设计系统 | `docs/design/05-UI-DESIGN-SYSTEM.md` |
| `guideline.components` | 公共组件目录 | `docs/design/COMPONENTS.md` |
| `guideline.page-patterns` | 页面模式 | `docs/design/PAGE-PATTERNS.md` |
| `guideline.ui-delivery` | UI/UX 验收清单 | `docs/design/UI-DELIVERY-CHECKLIST.md` |
| `guideline.navigation` | 导航与项目上下文 | `docs/standards/15-NAVIGATION-AND-PROJECT-CONTEXT.md` |
| `guideline.testing` | 测试与质量门禁 | `docs/standards/08-TESTING-STANDARD.md` |
| `guideline.agents` | AI Agent 工程入口 | `AGENTS.md` |

## 已确认的缺口与统计边界

- `.page` 的 72rem 居中上限覆盖多数页面，平台 Tab 也重复同值；宽屏数据页的空间利用待视觉审议。角色页在同一元素上覆盖为 90rem，仍居中，可能与 72rem 的 Tab 错位。
- DataTable 为只读原生 table 组合，分页、筛选、排序行为不由它统一；用户与审计重复分页结构，任务把页码放 URL。
- 共享表单字段外观为 `.role-input`，账号有专门 Field/FormError，其他模块多在页面中组合。
- Drawer/Sheet、数据图表、页面过渡、共享排序和批量操作没有生产资产。
- 正式视觉基线只有设置页的四张 macOS 截图。manifest 中的 E2E 对业务子组件标为“页面间接覆盖”，不能解读为逐项独立测试。

具体差异和建议见 `frontend-consistency-audit.md` 与 `frontend-gap-analysis.md`。
