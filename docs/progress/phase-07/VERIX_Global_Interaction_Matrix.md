# VERIX 全局公共交互矩阵

日期：2026-12-08
范围：Sidebar、Header、Breadcrumb、Command Palette、Search、Dropdown、Dialog、Drawer、Toast、Tooltip、Popover、Context Menu、Scrollbar、快捷键、路由过渡、用户菜单。
证据：源码、现有组件测试、E2E；不以文档名称判断。
状态：READY / IMPROVE / MISSING / DUPLICATE / BLOCKED / EXCLUDED。

## 1. 矩阵

| 交互 | 实现/文件 | 实际覆盖 | 键盘/无障碍 | 测试证据 | 问题 | 状态 | 建议阶段 |
|---|---|---|---|---|---|---|---|
| Sidebar 主导航 | `layouts/app-shell/sidebar.tsx`、`navigation.ts` | 全 `/app`；分组/权限/折叠/移动遮罩；折叠状态 localStorage | 链接 aria-label/title；折叠 CSS tooltip；skip link | `app-shell.test.tsx`、导航单测/E2E | 移动侧栏无 Escape/焦点陷阱；背景可 Tab | IMPROVE | 07.1 |
| Header/TopBar | `layouts/app-shell/topbar.tsx` | 全 `/app`；主题、用户菜单、移动菜单 | 原生 button；aria-label | `app-shell.test.tsx` | 无路由级 loading/过渡 | READY | 07.1（过渡） |
| Breadcrumb | `topbar.tsx` `Breadcrumbs` | 全 `/app` | nav/ol | `app-shell.test.tsx` | 只显示“分组 / 模块”，缺页面名；`aria-current=page` 落在模块 | IMPROVE | 07.1 |
| Command Palette | `design-system/components/command-palette.tsx` | 首页、个人设置、Access、System Console | combobox/listbox、Arrow、Home/End、Enter、Escape、Tab 循环 | `command-palette.test.tsx`、页面 E2E | 快捷键监听分散；无全局入口；items 由各页自建 | READY | 07.1 |
| Global Search | 无全局搜索 | — | — | — | 仅 Command Palette 的本地入口索引；没有跨模块搜索 | MISSING | 07.1 |
| Search 输入 | `SearchInput` | 用户/角色/权限 | 搜索语义/清除 | `data-components.test.tsx`、Access E2E | 平台审计/任务用原生 input；审计“动作搜索”后端是精确匹配 | IMPROVE | 07.1 |
| Dropdown / Select | 原生 `<select>`；无公共 Select | 用户/角色/审计/任务/调度/配置 | 原生 select 键盘可用 | 页面 E2E | 外观、宽度、移动端不一致；无法统一选项/空态 | MISSING | 07.1 |
| User Menu | `sidebar.tsx` `UserMenu` | TopBar | Escape/外点关闭、menu/menuitem、初始 focus | `app-shell.test.tsx` | 无 Tab 陷阱/Arrow 导航；头像重复 Avatar | IMPROVE | 07.1 |
| Row Action Menu | `design-system/components/row-action-menu.tsx` | 用户/角色/审计/任务/调度 | menu/menuitem、Escape、初始 focus | `data-components.test.tsx` | 无 Arrow/Home/End；无 focus trap；与 UserMenu 两套 | IMPROVE | 07.1 |
| Dialog（确认） | `ConfirmDialog` | 账号、角色、用户、配置、任务、调度 | alertdialog、Escape、初始 focus/恢复 | `data-components.test.tsx`、页面 E2E | 无 Tab 焦点陷阱；description 只支持字符串 | IMPROVE | 07.1 |
| Dialog（帮助） | `pages/login-page/help-dialog.tsx` | 登录 | Escape、初始 focus | `login-page.test.tsx` | 自写 dialog，与 ConfirmDialog 重复；无 trap | DUPLICATE/IMPROVE | 07.1 |
| Drawer | `design-system/components/drawer.tsx` | 调度编辑、用户/角色/权限详情 | dialog/aria-modal、Escape、初始 focus/恢复、滚动锁定 | `data-components.test.tsx`、E2E | **无 Tab 焦点陷阱** | IMPROVE | 07.1 |
| Toast | `components/toast.tsx` | 全应用 | role=status/alert、关闭、自动消失 | `feedback.test.tsx`、页面 E2E | 无 hover/focus 暂停；登记名 Toast 与实现不符 | IMPROVE | 07.1/07.3 |
| Tooltip | 侧栏 CSS `::after` | 折叠侧栏 | title/aria-label 已存在；tooltip 仅视觉 | 无独立测试 | 无通用 Tooltip；键盘 focus 可见但 DOM 无 role=tooltip | MISSING | 07.1 |
| Popover | 无通用；UserMenu/RowMenu 自写 | TopBar、表格行 | Escape/外点 | 同上 | 定位、碰撞、焦点、关闭策略重复 | MISSING | 07.1 |
| Context Menu | 无右键菜单；`RowActionMenu` 是行操作 | 数据表 | 同上 | 同上 | 无通用 context menu；如后续需要另建 | EXCLUDED（当前无需求） | 07.1 记录 |
| Scrollbar | 浏览器原生；少量 `scrollbar-width: thin` | 全部 | — | 无 | 无统一滚动条/溢出策略；数据表局部滚动 | IMPROVE | 07.4 |
| Keyboard 快捷键 | 各页 document keydown：Home、Account（4 个 section）、Access、System Console | Ctrl/⌘K；Access `/` 聚焦搜索；Escape 弹层 | — | `settings.spec.ts`、Access/Account E2E | 无注册中心；重复监听；页面卸载才移除；容易冲突 | DUPLICATE/IMPROVE | 07.1 |
| 路由过渡 | 无 | — | — | — | 应用页面同步 import；只有 `/design` lazy；无 loading/progress | MISSING | 07.1/07.6 |
| 移动导航 | `Sidebar` + overlay | <760px | 打开按钮/关闭按钮/遮罩 | `app-shell.test.tsx` | 无 Escape 关闭、无焦点陷阱、无 aria-modal | IMPROVE | 07.1 |
| 滚动/回到顶部 | 无 | — | — | — | 长页面无统一回到顶部 | MISSING（低优先级） | 07.4 |

## 2. 交互共性问题

1. **弹层基础能力不足**：Dialog/Drawer/Menu 都各自处理部分焦点逻辑，但没有可复用的 `FocusTrap`；Tab 可以离开弹层，移动导航背景仍可操作。
2. **菜单键盘模型不完整**：`RowActionMenu`/`UserMenu` 只有 Escape/初始 focus，没有 ArrowUp/Down/Home/End，也没有 typeahead。
3. **快捷键是页面私有**：Home、Account 的 4 个 section、Access、System Console 分别注册 document listener；无统一 `aria-keyshortcuts` 策略/冲突处理。
4. **搜索/筛选不统一**：Access 使用 `SearchInput` + `FilterGroup`；平台审计/任务/调度使用原生 input/select；审计搜索是后端 action 精确筛选，不是 Demo 的跨字段模糊搜索。
5. **面包屑语义错误**：当前页名不显示；`aria-current` 指向模块而不是页面。
6. **缺少路由过渡**：平台页面切换没有统一 loading/进度；只有 auth pending 和 design lazy fallback。
7. **弹层视觉分叉**：Access Inspector、平台固定 Inspector、调度 Drawer、登录 HelpDialog 是四种容器/详情模式。

## 3. 建议的 07.1 公共交互范围

- 新增 `FocusTrap`（或等价 hook）并接入 Drawer、ConfirmDialog、UserMenu、RowActionMenu、移动 Sidebar。
- 新增通用 `Menu` 键盘模型（Arrow/Home/End/Escape/外点/触发器焦点）、通用 `Popover` 定位/碰撞。
- 新增 `ShortcutProvider`/`useShortcut`，迁移 4 处 CtrlK 监听；明确全局/页面级冲突规则。
- 新增 `Select`/`Combobox` 基础件，迁移平台筛选；保留原生 select 作为无障碍回退或统一封装。
- 新增 `Tooltip`，替换侧栏 CSS `::after`。
- 修正 Breadcrumb 当前页；移动导航补齐 Escape/焦点/aria-modal。
- 统一页面路由 loading/transition；避免在业务页重复实现。

## 4. 不应重复建设

- 已有 Button/Input/FormField/DataTable/Pagination/Toast/CommandPalette 的核心实现，07.1 不应重写。
- Drawer/ConfirmDialog 已有 portal/Escape/初始焦点/滚动锁定，优先补 FocusTrap 和 API 兼容，不换第三方弹层库。
- 搜索不应引入第二套 query 框架；先统一现有 SearchInput/CommandPalette 的使用边界。
