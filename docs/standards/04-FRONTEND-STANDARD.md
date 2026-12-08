# 04 · 前端工程规范（Frontend 2.0）

当前阶段：Phase 03 已验收功能基线，Phase 03.3 Modular UI & Spatial Hierarchy 已实现，待人工验收。权威设计/架构输入是 [Frontend 2.0 执行包](../frontend-v2/README.md)、[Design System](../frontend-v2/01_DESIGN_SYSTEM.md)、[工程架构](../frontend-v2/02_ARCHITECTURE.md) 与 [ADR-0012](../adr/0012-frontend-v2-foundation.md)。

## 目录结构

```text
apps/frontend/src/
  app/                 启动、Provider、路由、Error Boundary
  design-system/       tokens、主题、公共组件、开发预览使用的样式基础
  modules/auth/        API 会话、认证状态、访问守卫
  layouts/auth-layout/ 认证布局（/recover 使用；桌面 42/58，移动端单列）
  layouts/app-shell/   登录后内嵌式全局框架：侧栏、顶栏、面包屑、用户菜单、上下文面板
  modules/home/        个人质量工程工作台与真实数据读取
  pages/               登录、Playground 与 NotFound
  shared/api/          Fetch 客户端、错误映射
  shared/lib/          通用非业务工具
  api/generated/       后端 OpenAPI 生成类型（禁止手改）
```

依赖方向：`app` 组合页面与模块；页面依赖 `design-system`、`shared` 和模块公开入口；`design-system` 不依赖页面或业务模块；`shared` 不依赖页面、模块或设计系统组件。Phase 01 尚无业务 feature，后续模块目录在 Phase 02/03 按真实需求建立。

## 主题与 Token

- `design-system/styles/tokens.css` 是唯一语义 Token 源；组件样式只能使用 `--vx-*` 变量。
- 默认深色；`ThemeProvider` 持久化到 `localStorage` 的 `verix-theme`，并同步 `data-theme`、`color-scheme` 和 `theme-color`。
- `index.html` 的内联脚本在首次绘制前恢复主题；不得删除或把主题初始化移到 React 首帧之后。
- 新增颜色、间距、字号、圆角、控件高度或动效时先扩展 Token，再在组件中使用；禁止在页面中硬编码品牌色。
- Surface 固定五种变体：Standard（弱边框/12px）、Feature（焦糖/16px）、Subtle（弱底/可选边框）、Open（无容器）、Elevated（浮层/16px+阴影）。禁止全部同一种卡片，也禁止全部取消容器。
- 深色主题 Surface 0–4 固定为 `#10110F`/`#151613`/`#1D1F1B`/`#262823`/`#30332C`；侧栏 `#35271F`，边框 subtle/default/strong `#2B2E27`/`#34382F`/`#454A3F`，文字 primary/secondary/muted `#F0F1EB`/`#B5BAAF`/`#92988C`。页面不得散落旧灰色背景或自行覆盖。浅色主题保持不变。
- 色阶为 app → workspace → subtle → content → elevated；Feature 是品牌分支。容器使用 `border.weak`，内部列表使用 `border.hairline`。
- 品牌方向：暖沙陶灰 × 焦糖浓棕 × 电光青柠（[Color System V2.1](../design/FRONTEND-V2-COLOR-SYSTEM.md)）；避免霓虹、装饰性渐变、玻璃拟态、堆叠卡片和无意义英文标语。

## 公共组件

- 统一从 `@/design-system` 导入；组件源码位于 `design-system/components/`。
- 组件覆盖适用的默认、悬停、聚焦、禁用、加载和错误状态；表单错误必须关联控件。
- 原生 HTML 语义优先；需要复杂浮层、表格或画布时先评估成熟原语，不在页面内重复实现。
- 新增/修改公共组件时同步更新 [组件登记](../design/FRONTEND-V2-COMPONENTS.md)、[JSON 清单](../design/frontend-v2-components.json)、单元测试和 Playground。
- 运行 `pnpm --filter @verix/frontend components:check`；该检查同时禁止设计系统源码中的硬编码十六进制颜色。

## 路由与访问控制

- 使用 React Router 7 手动路由表；Phase 03 提供 `/` → `/app`、`/login` 登录、`/app` 受保护首页、开发环境 `/design` 和 `*`。
- `/design` 只在 `import.meta.env.DEV` 为真时注册；生产构建不得包含预览路由或预览 chunk。
- 受保护页面统一使用 `RequireAuth`；未登录重定向 `/login`，会话过期通过 `location.state.expired` 提示。需要页面级权限时使用 `RequirePermission`；客户端守卫只改善体验，后端始终执行最终授权。
- 登录成功后的跳转只接受同源内部路径；禁止协议相对、绝对 URL、`javascript:`、`/login` 自循环和反斜杠绕过，统一回退 `/app`。
- 导航由 `src/layouts/app-shell/navigation.ts` 的 Navigation Registry 统一声明，只登记已实现路由；Global Navigation 仅一级模块；ModuleTabs/ModuleLayout 当前仅测试使用，生产页面分类由 Access/System Console 等工作区自行渲染；所有层级均按权限过滤。禁止为填充菜单创建占位页面。
- Phase 03 只实现首页；其他业务页面在后续阶段连同真实路由、权限和导航声明一起加入。

## App Shell 与首页

- `AppShell` 使用 12px 外边距与 12px 间隙；焦糖侧栏独立成层，主工作区包含 60px 顶栏、轻量分隔线、页面出口和可选上下文面板。
- 侧栏展开 216px、折叠 68px，状态写入本地偏好；底部折叠为紧凑图标按钮。
- 侧栏选中态使用低对比深色叠加背景、青柠文字/图标和左侧 3px 标记；不使用整块青柠填充。内容区使用 `surface.workspace` 与 32px 页面边距。
- 移动端 ≤900px 使用内嵌抽屉与遮罩；≤640px 收敛用户菜单文字和面包屑层级。
- 首页采用 ORBIT Bento Workspace：桌面约 65:35 非等宽两行；第一行为工作概览（Feature）与运行状态，第二行为快捷访问与最近动态。≤1100px 单列；390/320px 保持纵向流与可操作抽屉导航。不采用等宽三卡统计或传统大屏。
- 首页数据只来自真实接口：`/identity/profile`（显示名称，失败回退 username）、`/projects`（`project:read`）、`/tasks`（`task:read`，最近 100 条内按 actor 过滤）、`/system/health`（`system:read`）与 `/audit/events`（`audit:read`）。没有聚合接口就不展示趋势图，不抓全量日志做伪聚合。
- 运行状态只展示健康检查中的 PostgreSQL/Redis/RabbitMQ 与总体状态；未知/失败不得计为正常，不展示 uptime 或未授权服务字段。
- 最近动态优先审计事件（最近 4 条、按登录/操作/安全筛选）；无审计权限时回退到当前账号任务动态。无权限或空数据使用合法空态，不提供死链接。
- 快捷访问与命令面板由 Navigation Registry 的授权叶子生成，支持 Ctrl/⌘K、方向键、Enter、Escape 与焦点归还；不得索引未授权或未实现路由。最近访问只存内部路径与名称，按账号隔离，并按当前权限清理。
- 加载、空数据、无权限、接口异常必须按模块隔离；401 由会话层处理，403 显示无权限，其他错误提供局部重试。刷新保留旧数据并标记更新中/上次结果；无自动轮询，首页只保留一个刷新操作。
- 正式页面不展示示例数据、状态切换器、虚构通知数、开发阶段说明或开发工具入口；`/design` 只在开发环境按 URL 受控访问，不进入生产导航。

## 用户与权限统一工作区

- `/app/settings/users`、`/roles`、`/permissions` 统一渲染 `AccessWorkspacePage`；`/app/settings` 按当前权限跳转首个可用视图。页面只有一个 h1「用户与权限」，不再有三套 ManagementPage 页头/指标/ModuleTabs。
- 顶部三张摘要卡使用真实全量统计：用户总数与启用数来自 `limit=1` 的服务端 `total`，角色使用 `RoleCatalog.stats`，权限使用完整目录；分页条数不得冒充全量。无权限的摘要与视图不渲染。
- 工作区采用统一分段（用户/角色/权限）、视图内查询/筛选/分页/刷新和真实主操作；右侧检查器展示选中行的详情，桌面独立滚动，≤1100px 堆叠，表格允许局部横向滚动。
- 列表行可点击或键盘 Enter/Space 选中；用户→角色、角色成员→用户、权限关联角色→角色使用 `?q=&focus=1` 跳转并自动选中目标首条。来源页查询/筛选/分页/选中/滚动按用户分键写入 sessionStorage（不含令牌/凭据），返回时恢复；不写入 URL。
- 用户/角色/权限的新建、编辑、启停、删除、角色分配、权限配置、重置密码继续复用原有真实接口、校验、抽屉、确认与 Toast；不因合并页面删除能力。
- 新建与密码重置不提交明文密码：CSPRNG 生成 32 字节一次性原码，只提交 SHA-256 摘要；原码仅显示一次，不写日志、localStorage 或 URL。
- 后端的最后管理员、当前账号、内置角色、已绑定角色、权限与审计规则保持不变；UI 禁用只作解释，服务端 403/409 是最终结果。按用户的有效权限聚合后端未提供，界面不以前端角色并集推断。
- 复用 DataTable（扩展 selectable/selected）、DataToolbar、SearchInput、SegmentedFilter、Pagination、RowActionMenu、Drawer、ConfirmDialog、RoleBadgeList；不新增表格/权限系统。

## 系统设置 / System Console

- 一个全局入口 `/app/platform`，默认 `/health`（有 `system:read`）；七类路由 `/health|general|security|audit|tasks|schedule|about` 保持深链接；用户与权限仍在 `/app/settings/*`，个人设置仍从头像进入。
- 页面只保留 h1「系统设置」；使用顶部横向分类（图标 + active 下划线），760px 以下横向滚动；分类按权限过滤，路由/刷新/返回/书签兼容；不再使用左侧二级栏。
- 三种布局：运行状态使用 Bento 监控；系统参数/认证安全使用主表单 + 右侧状态；审计/任务/调度使用查询列表 + 右侧固定 Inspector；系统信息只读。
- 配置只能使用后端白名单 5 键；显示版本、原值→新值差异、保存确认；`login_attempts` 安全组必须提交 `confirm_security`；409 保留草稿并提示刷新；保存后立即生效由后端缓存失效/审计保障。
- 审计只读；筛选/分页/详情/导出使用服务端契约；导出仅 `audit:export`；无删除/修改入口，敏感字段按后端模型脱敏。
- 后台任务只接平台维护任务；详情展示真实 result/attempts；无独立日志 API，不生成假日志；取消/重试使用后端状态机与权限。
- 调度只接已注册列表与更新；`next_run_at` 直接使用服务端值，不在浏览器计算 cron；无新建/删除时不显示入口。
- 健康只展示当前 readiness/依赖与任务服务；无历史采样不展示趋势；未知/不可用不标正常。
- 系统信息仅使用 `/system/version` 与 `/system/defaults`；不展示环境变量、连接串、内部路径或拓扑。
- Ctrl/⌘K 复用 CommandPalette 搜索分类；表格/抽屉/确认/焦点/减少动效沿用公共体系；正常文字 WCAG AA，控件/焦点/图表非文字对比度达标。

## 个人设置 / Personal Studio

- `/app/account?section=profile|security|preferences|sessions|access`，仅从右上角账号菜单进入，不新增侧栏一级入口；页面只保留一个 h1「个人设置」。
- 210px 局部导航 + 内容面板；局部导航在 760px 以下横向滚动；内容两列到单列，不产生页面横向溢出。
- 真实字段：profile 仅 `username`/`display_name`；用户编号来自 `/me id`，账号类型来自 `is_admin`；邮箱/头像无契约，不展示。
- 密码规则以服务端 15–1024 字符为准；密码只在内存，不写 URL、localStorage、日志、埋点或截图；确认对话框只作 UX，服务端仍最终裁决。
- 主题使用 ThemeProvider 的 `ThemePreference`（dark/light/system）与 `previewTheme/clearPreview`；页面不得直接改 `documentElement`。保存写入 `verix-theme`，系统模式由 `prefers-color-scheme` 解析。
- 分类切换/路由离开/刷新由页面级 `useBlocker` + 自定义对话框保护；取消保留草稿，放弃回滚主题预览；保存中禁止重复提交。
- 会话只有真实 `id/created_at/expires_at/current`，不展示虚构设备名/IP；当前会话不可撤销。
- 有效权限来自 `/me` 当前会话权限数组，只读按前缀分组；分母为返回数组长度，不伪造平台权限总数。
- 密度/时区/语言个人偏好与手动减少动效无个人契约，不展示假控件；系统减少动效由媒体查询生效。
- Ctrl/⌘S 保存当前表单；Ctrl/⌘K 复用 CommandPalette 搜索分类（account 隐藏英文 kicker）。

## 认证页面

- 登录页使用页面级 ORBIT Auth Shell：桌面品牌叙事区与身份验证区约 58/42，移动端表单优先、视觉区后置；表单最大宽度 420px，控件使用 `xl`（52px）。`/recover` 继续使用 `AuthLayout`（42/58），两者共享认证契约但不共享视觉布局。
- 登录页顶栏提供真实主题切换与“减少动效”控制；持续轨道动效必须可暂停，并遵守 `prefers-reduced-motion`。品牌叙事只表达概念阶段，不伪装实时服务或运行指标。
- 账号 `autocomplete=username`，密码 `autocomplete=current-password`；密码显示/隐藏使用可访问按钮；不得阻止密码粘贴。Caps Lock 提示使用真实键盘状态，不作为错误。
- 登录控件覆盖空字段、服务端 401/429/503、网络失败、超时、加载与重复提交保护；认证失败不得泄露账户是否存在。服务端错误聚焦可读错误区域，字段错误关联控件。
- 帮助入口只解释平台管理员发放一次性设置凭据的真实流程，不提供自助找回、虚构联系方式或未实现的 SSO/记住登录入口；登录页不放置 `/recover` 直达入口。
- Token 只保存在内存，刷新依赖同源 Cookie 与 CSRF；不得新增后端未支持的注册、找回、记住登录或 SSO 入口。
- 登录页不得使用 Mock 成功替代真实接口；UI 测试可用隔离 fixture，真实登录由隔离集成门禁验证。

## API 与认证

- 使用 `shared/api/client.ts` 的原生 Fetch 客户端；不新增 Axios 或第二套请求封装。
- 同源相对路径、JSON、CSRF、超时、取消、401/403 钩子和统一错误映射由客户端负责；调用方不复制这些逻辑。
- OpenAPI 类型通过 `make api-generate` 生成；禁止手改 `src/api/generated/schema.d.ts`，用 `make api-check` 检查漂移。
- 认证令牌只保存在内存；刷新使用同源 Cookie；不修改认证协议、Cookie 策略或 CSRF 规则。
- 服务端缓存方案尚未引入；Phase 02/03 出现真实数据页时，基于查询键、取消、失效和会话隔离重新评估。

## 中文与文案

Phase 01 产品语言为简体中文。用户可见文案必须语义明确，涵盖提示、错误、占位符和无障碍名称；品牌、代码和必要技术术语可保留原文。国际化框架与双语资源是否恢复，在 Phase 02/03 按真实页面需求决策；决策前不引入第二套文案机制。

## 质量门禁

```sh
pnpm --filter @verix/frontend check
pnpm --filter @verix/frontend test
pnpm --filter @verix/frontend build
make test-e2e
make visual
make api-check
```

- 单元/集成：Vitest + Testing Library + jsdom。
- 浏览器：Playwright Chromium、Firefox、WebKit；Playground 使用真实组件和静态示例，不伪造业务接口。
- 可访问性：Playwright + axe WCAG 2 A/AA；同时人工检查键盘、焦点、减少动效和窄屏。
- 视觉：Playwright 截图比较；macOS 基线已建立，Linux 基线待 CI 环境固定后补充。正式视觉差异先排查原因，禁止用更新基线掩盖缺陷。
- 无法执行的检查必须标记 NOT RUN 并说明原因。

## 视觉验收

- 复杂页面、新交互和全局视觉变更先提供预览并取得确认。
- 开发预览入口：`pnpm --filter @verix/frontend dev` → `http://127.0.0.1:5173/design`；Docker 开发栈 → `http://127.0.0.1:8080/design`。
- Playground 仅用于开发与设计验收，不属于生产业务入口；不得在正式导航中提供入口。
## 角色与权限管理

- 路由 `/app/settings/roles`、`/app/settings/permissions` 与用户管理共用 AccessWorkspacePage 页面级导航；分别要求 `role:read`、`permission:read`。ModuleTabs 当前仅测试使用。
- 角色编辑/授权/状态/删除按 `role:create/update/delete` 条件渲染；权限目录只读，权限码由后端注册，禁止前端任意创建。
- 角色停用后不参与有效授权；有用户绑定的自定义角色不可删除；内置角色由后端保护。
- 权限目录展示真实注册权限、模块、保护级别和关联角色；不伪造风险等级。
- 用户角色分配只能新增启用角色；已有停用角色可保留或解除，服务端最终校验。
- 角色写入、状态变化、删除与用户角色分配继续写入审计事件。
