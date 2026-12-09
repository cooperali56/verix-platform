# Frontend 2.0 公共组件登记

状态：Phase 05–06 Platform Settings、ORBIT Login/Home 01–02 与 Personal Studio 已实现；2026-12-08 Deep Black 全局深色深化完成，待人工验收。机器可读清单为 [frontend-v2-components.json](frontend-v2-components.json)，由 `pnpm --filter @verix/frontend components:check` 校验。

## 使用约定

- 统一从 `@/design-system` 导入公共组件，不直接引用组件目录内的私有文件。
- 颜色、尺寸、圆角、动效必须使用 `src/design-system/styles/tokens.css` 的语义 Token；当前为 Color System V2.3 · Deep Black（`#10110F`/`#151613`/`#1D1F1B`/`#262823`/`#30332C`，侧栏 `#35271F`，青柠主操作），禁止在业务页面或组件中硬编码品牌色、旧灰色背景或自行覆盖 Surface。浅色主题不变。
- 色彩定义、对比度与迁移记录见 [FRONTEND-V2-COLOR-SYSTEM.md](FRONTEND-V2-COLOR-SYSTEM.md)。
- 主题只通过 `ThemeProvider`/`useTheme` 管理，不在页面中直接改 `documentElement` 或复制主题变量。
- 组件状态至少覆盖适用的默认、悬停、聚焦、禁用、加载和错误；表单错误必须关联到控件。
- 新增或修改公共组件时同步更新 JSON 清单、本文档、单元测试和 Playground 展示，然后运行 `components:check`。
- 本阶段不新增业务页面、表格、流程画布或复杂浮层；出现真实复用需求后再评估扩展。

## 组件清单

| ID | 组件 | 源码 | 主要变体/状态 | 测试 |
|---|---|---|---|---|
| `core.theme-provider` | `ThemeProvider` | [theme.tsx](../../apps/frontend/src/design-system/theme.tsx) | dark/light/system、预览/清除、持久化、跨标签页 | [theme.test.tsx](../../apps/frontend/tests/theme.test.tsx) |
| `core.theme-toggle` | `ThemeToggle` | [theme-toggle.tsx](../../apps/frontend/src/design-system/theme-toggle.tsx) | dark/light、hover、focus | [theme.test.tsx](../../apps/frontend/tests/theme.test.tsx) |
| `core.brand-mark` | `BrandMark` | [brand-mark.tsx](../../apps/frontend/src/design-system/components/brand-mark.tsx) | sm/md/lg、装饰/有标签 | [brand-mark.test.tsx](../../apps/frontend/tests/brand-mark.test.tsx) |
| `control.command-palette` | `CommandPalette` | [command-palette.tsx](../../apps/frontend/src/design-system/components/command-palette.tsx) | 本地授权索引、结果/空态、键盘选中、焦点归还 | [command-palette.test.tsx](../../apps/frontend/tests/command-palette.test.tsx) |
| `control.button` | `Button` | [button.tsx](../../apps/frontend/src/design-system/components/button.tsx) | primary/secondary/ghost/danger、sm/md/lg/xl、loading、disabled | [form-controls.test.tsx](../../apps/frontend/tests/form-controls.test.tsx) |
| `control.input` | `Input` | [input.tsx](../../apps/frontend/src/design-system/components/input.tsx) | sm/md/lg/xl、hover、focus、disabled、error、前后插槽 | [form-controls.test.tsx](../../apps/frontend/tests/form-controls.test.tsx) |
| `control.password-input` | `PasswordInput` | [password-input.tsx](../../apps/frontend/src/design-system/components/password-input.tsx) | 显示/隐藏、focus、disabled、error | [form-controls.test.tsx](../../apps/frontend/tests/form-controls.test.tsx) |
| `control.label` | `Label` | [label.tsx](../../apps/frontend/src/design-system/components/label.tsx) | 默认、必填、提示 | [form-controls.test.tsx](../../apps/frontend/tests/form-controls.test.tsx) |
| `control.form-field` | `FormField` | [form-field.tsx](../../apps/frontend/src/design-system/components/form-field.tsx) | 默认、提示、错误、必填、附加说明 | [form-controls.test.tsx](../../apps/frontend/tests/form-controls.test.tsx) |
| `control.checkbox` | `Checkbox` | [checkbox.tsx](../../apps/frontend/src/design-system/components/checkbox.tsx) | 选中/未选/不确定、disabled、error | [form-controls.test.tsx](../../apps/frontend/tests/form-controls.test.tsx) |
| `control.link` | `Link` | [link.tsx](../../apps/frontend/src/design-system/components/link.tsx) | inline/standalone、external、focus | [form-controls.test.tsx](../../apps/frontend/tests/form-controls.test.tsx) |
| `core.icon` | `Icon` | [icon.tsx](../../apps/frontend/src/design-system/components/icon.tsx) | sm/md/lg、装饰/有标签 | [form-controls.test.tsx](../../apps/frontend/tests/form-controls.test.tsx) |
| `feedback.spinner` | `Spinner` | [spinner.tsx](../../apps/frontend/src/design-system/components/spinner.tsx) | sm/md/lg、有标签、减少动效 | [feedback.test.tsx](../../apps/frontend/tests/feedback.test.tsx) |
| `feedback.alert` | `Alert` | [alert.tsx](../../apps/frontend/src/design-system/components/alert.tsx) | info/success/warning/danger、action | [feedback.test.tsx](../../apps/frontend/tests/feedback.test.tsx) |
| `feedback.status-badge` | `StatusBadge` | [status-badge.tsx](../../apps/frontend/src/design-system/components/status-badge.tsx) | success/failure/warning/running/neutral | [feedback.test.tsx](../../apps/frontend/tests/feedback.test.tsx) |
| `feedback.status-page` | `StatusPage` | [status-page.tsx](../../apps/frontend/src/design-system/components/status-page.tsx) | 403/404/500/offline、语义标题与恢复操作 | [status-page.test.tsx](../../apps/frontend/tests/status-page.test.tsx) |
| `feedback.tooltip` | `Tooltip` | [tooltip.tsx](../../apps/frontend/src/design-system/components/tooltip.tsx) | top/bottom、hover/focus、role=tooltip | [tooltip.test.tsx](../../apps/frontend/tests/tooltip.test.tsx) |
| `feedback.toast` | `ToastProvider` / `useToast` | [toast.tsx](../../apps/frontend/src/design-system/components/toast.tsx) | info/success/warning/danger、自动/手动关闭 | [feedback.test.tsx](../../apps/frontend/tests/feedback.test.tsx) |
| `feedback.skeleton` | `Skeleton` | [skeleton.tsx](../../apps/frontend/src/design-system/components/skeleton.tsx) | text/circle/rect、多行、减少动效 | [feedback.test.tsx](../../apps/frontend/tests/feedback.test.tsx) |
| `feedback.empty-state` | `EmptyState` | [empty-state.tsx](../../apps/frontend/src/design-system/components/empty-state.tsx) | 默认、带操作 | [feedback.test.tsx](../../apps/frontend/tests/feedback.test.tsx) |
| `feedback.error-state` | `ErrorState` | [error-state.tsx](../../apps/frontend/src/design-system/components/error-state.tsx) | 默认、请求编号、重试 | [feedback.test.tsx](../../apps/frontend/tests/feedback.test.tsx) |
| `layout.page-header` | `PageHeader` | [page-header.tsx](../../apps/frontend/src/design-system/components/page-header.tsx) | eyebrow、标题、说明、操作 | [page-layout.test.tsx](../../apps/frontend/tests/page-layout.test.tsx) |
| `layout.page-section` | `PageSection` | [page-section.tsx](../../apps/frontend/src/design-system/components/page-section.tsx) | 标题、说明、操作、aria-labelledby | [page-layout.test.tsx](../../apps/frontend/tests/page-layout.test.tsx) |
| `layout.surface` | `Surface` | [surface.tsx](../../apps/frontend/src/design-system/components/surface.tsx) | standard / feature / subtle / open / elevated | [page-layout.test.tsx](../../apps/frontend/tests/page-layout.test.tsx) |
| `layout.workspace-hero` | `WorkspaceHero` | [workspace-hero.tsx](../../apps/frontend/src/design-system/components/workspace-hero.tsx) | eyebrow、34px 标题、说明、操作 | [page-layout.test.tsx](../../apps/frontend/tests/page-layout.test.tsx) |
| `data.metric` | `Metric` | [metric.tsx](../../apps/frontend/src/design-system/components/metric.tsx) | 图标、标签、38px 数值、说明、加载 | [page-layout.test.tsx](../../apps/frontend/tests/page-layout.test.tsx) |
| `data.timeline` | `Timeline` / `TimelineItem` | [timeline.tsx](../../apps/frontend/src/design-system/components/timeline.tsx) | 1px 连接线、7px 状态节点、标题/元信息 | [page-layout.test.tsx](../../apps/frontend/tests/page-layout.test.tsx) |

## 布局登记

| ID | 布局 | 源码 | 变体/状态 | 测试 |
|---|---|---|---|---|
| `layout.auth` | `AuthLayout` | [auth-layout.tsx](../../apps/frontend/src/layouts/auth-layout/auth-layout.tsx) | 桌面 42/58、移动端单列、Editorial 品牌区、深/浅主题 | [login-page.test.tsx](../../apps/frontend/tests/login-page.test.tsx) |
| `layout.app-shell` | `AppShell` | [app-shell.tsx](../../apps/frontend/src/layouts/app-shell/app-shell.tsx) | 桌面/平板/移动、展开/折叠、深/浅主题、菜单、上下文面板；12px 内嵌、16px 圆角 | [app-shell.test.tsx](../../apps/frontend/tests/app-shell.test.tsx) |
| `layout.module-tabs` | `ModuleTabs` | [module-tabs.tsx](../../apps/frontend/src/layouts/app-shell/module-tabs.tsx) | 模块页签、权限过滤、单页高亮；**当前仅测试使用** | [app-shell.test.tsx](../../apps/frontend/tests/app-shell.test.tsx) |
| `layout.system-console` | `SystemConsoleLayout` | [system-console-layout.tsx](../../apps/frontend/src/modules/platform/system-console-layout.tsx) | 顶部横向 7 分类、权限过滤、深/浅主题、窄屏横向 | [settings.spec.ts](../../apps/frontend/e2e/settings.spec.ts) |
| `layout.module-layout` | `ModuleLayout` | [module-layout.tsx](../../apps/frontend/src/layouts/app-shell/module-layout.tsx) | ModuleTabs + 页面出口；**当前仅测试使用** | [app-shell.test.tsx](../../apps/frontend/tests/app-shell.test.tsx) |

Auth Layout 只用于登录等认证页面，不包含业务导航；桌面品牌区 42%、表单区 58%，移动端单列。品牌区采用 Editorial 极简排版，不使用几何背景图案。

## 页面模式

| 模式 | 组合 | 状态 | 源码 / 说明 |
|---|---|---|---|
| System Console | 单 h1 + 顶部横向分类 + 运行状态 Bento + 配置主/侧栏 + 数据列表/固定 Inspector | 已实施，待人工验收 | [system-console-layout.tsx](../../apps/frontend/src/modules/platform/system-console-layout.tsx)、[08_SYSTEM](../frontend-v2/08_SYSTEM.md) |
| Personal Studio | 单 h1 + 210px 局部导航 + 身份摘要 + 分组面板 + sticky dirty action bar + 主题预览/会话/权限分布 | 已实施，待人工验收 | [account-settings-page.tsx](../../apps/frontend/src/modules/account/account-settings-page.tsx)、[07_PERSONAL](../frontend-v2/07_PERSONAL.md) |
| Unified RBAC Workspace | 单 h1 + 三张真实摘要 + 分段 + selectable DataTable + Inspector（User/Role/Permission DetailPanel） | 已实施，待人工验收 | [access-workspace-page.tsx](../../apps/frontend/src/modules/access/access-workspace-page.tsx)；摘要与 Inspector 为页面级模式，DataTable 行选择已作为公共能力登记；关联使用 `q+focus`，来源查询/分页/选中/滚动按用户 sessionStorage 恢复 |

用户与权限统一工作区不新增第二套导航/表格：用户、角色、权限三个视图复用 DataTable、DataToolbar、SearchInput、SegmentedFilter、Pagination、RowActionMenu、Drawer 与 ConfirmDialog；具体页面验收见 [ORBIT-ACCESS-01](../progress/orbit-access-01.md)。

## 导入示例

```tsx
import {
  Button,
  FormField,
  Input,
  PasswordInput,
  StatusBadge,
  useToast,
} from '@/design-system'

<FormField id="username" label="账号" required>
  <Input autoComplete="username" />
</FormField>

<StatusBadge tone="success">已完成</StatusBadge>
```

## 资产校验

```sh
pnpm --filter @verix/frontend components:check
```

校验内容：ID 唯一、必需字段、`implemented` 状态、源码存在、导出名存在、测试路径存在、设计系统公开源码全部登记、组件样式不含硬编码十六进制颜色。

## 开发与验收入口

- Playground：`pnpm --filter @verix/frontend dev` 后访问 `http://127.0.0.1:5173/design`；Docker 开发栈为 `http://127.0.0.1:8080/design`。
- 单测：`pnpm --filter @verix/frontend test`
- E2E：`make test-e2e`
- 视觉基线：`make visual`（macOS 基准；Linux 基线待 CI 环境固定后补充）