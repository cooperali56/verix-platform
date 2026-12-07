# 04 · 前端工程规范（Frontend 2.0）

当前阶段：Phase 03 已验收功能基线，Phase 03.3 Modular UI & Spatial Hierarchy 已实现，待人工验收。权威设计/架构输入是 [Frontend 2.0 执行包](../frontend-v2/README.md)、[Design System](../frontend-v2/01_DESIGN_SYSTEM.md)、[工程架构](../frontend-v2/02_ARCHITECTURE.md) 与 [ADR-0012](../adr/0012-frontend-v2-foundation.md)。

## 目录结构

```text
apps/frontend/src/
  app/                 启动、Provider、路由、Error Boundary
  design-system/       tokens、主题、公共组件、开发预览使用的样式基础
  modules/auth/        API 会话、认证状态、访问守卫
  layouts/auth-layout/ 独立认证布局（桌面 42/58，移动端单列）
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
- 导航由 `src/layouts/app-shell/navigation.ts` 的 Navigation Registry 统一声明，只登记已实现路由；Global Navigation 仅一级模块，ModuleTabs 仅当前模块页面；两个层级均按权限过滤。禁止为填充菜单创建占位页面。
- Phase 03 只实现首页；其他业务页面在后续阶段连同真实路由、权限和导航声明一起加入。

## App Shell 与首页

- `AppShell` 使用 12px 外边距与 12px 间隙；焦糖侧栏独立成层，主工作区包含 60px 顶栏、轻量分隔线、页面出口和可选上下文面板。
- 侧栏展开 248px、折叠 64px，状态写入本地偏好；底部折叠为紧凑图标按钮。
- 侧栏选中态使用低对比深色叠加背景、青柠文字/图标和左侧 3px 标记；不使用整块青柠填充。内容区使用 `surface.workspace` 与 32px 页面边距。
- 移动端 ≤900px 使用内嵌抽屉与遮罩；≤640px 收敛用户菜单文字和面包屑层级。
- 首页采用 Modern Modular UI / Bento Grid：开放式欢迎区；三个独立指标模块（可见项目 Feature、处理中任务 Standard + 信息蓝图标、工作记录 Standard + 青柠图标）；我的工作、工作动态时间线、最近访问均为独立容器。不采用传统统计大屏或账号/权限概览。
- 首页数据只来自真实接口：项目列表、任务列表（当前账号 + 处理中/已结束状态）、认证用户信息。没有接口的“最近访问”使用本地导航历史；“项目/任务详情”等未接入能力必须显式标注，不提供死链接或虚构统计。
- 加载、空数据、无权限、接口异常必须分别呈现；401 由会话层处理，403 显示无权限，其他错误提供重试。空状态优先使用 `EmptyState size="compact"`。
- 当前没有个人待办 API，首页“我的工作”映射为当前账号提交且状态为 queued/running/cancel_requested 的任务；“工作记录”为其余已结束任务；不得把它们描述为独立待办服务。
- 首页只保留一个刷新操作；开发预览不得作为正式首页入口，只在受控开发环境通过导航访问。
- 工作动态使用轻量 `Timeline`；正式首页不展示“能力边界”、开发阶段说明或未实现业务入口。
- 正式页面不展示开发工具入口；`/design` 只在开发环境按 URL 受控访问，不进入生产导航。

## 系统设置 / 用户管理

- 路由 `/app/settings/users`，使用 App Shell 的「平台管理 → 系统设置 → 用户管理」二级导航；页面权限 `user:read`。
- 操作按 `user:create` / `user:update` / `user:assign` / `user:status` / `user:reset-password` 条件渲染；后端 403/409 是最终结果。
- 新建与密码重置不提交明文密码：CSPRNG 生成 32 字节一次性原码，只提交 SHA-256 摘要；原码仅显示一次，不写日志、localStorage 或 URL。
- 用户通过 `/recover` 输入账号、一次性凭据和新密码完成激活；登录页不增加入口。
- 角色/权限管理页面未实现，不创建空壳路由；删除、批量、导入导出不在本阶段。
- 用户管理复用 DataTable、DataToolbar、SearchInput、SegmentedFilter、Pagination、RowActionMenu、MetricCard、Drawer、ConfirmDialog、RoleBadgeList、ManagementPage；不重复实现表格/抽屉。
- 当前账号不可在 UI 中停用自己或调整自己的角色；最后超级管理员保护仍由后端 409 最终裁决。

## 认证页面

- 认证页面使用 `AuthLayout`，不包含业务导航；桌面品牌区 42%、表单区 58%，移动端单列；表单最大宽度 420px。品牌区采用 Editorial 极简排版，不使用大型几何背景图案。
- 登录控件使用 `xl`（52px）尺寸变体；账号 `autocomplete=username`，密码 `autocomplete=current-password`；密码显示/隐藏使用可访问按钮。
- 表单必须覆盖空字段、服务端 401/429/503、网络失败、超时、加载与重复提交保护；认证失败不得泄露账户是否存在。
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

- 路由 `/app/settings/roles`、`/app/settings/permissions` 与用户管理共用 ModuleTabs；分别要求 `role:read`、`permission:read`。
- 角色编辑/授权/状态/删除按 `role:create/update/delete` 条件渲染；权限目录只读，权限码由后端注册，禁止前端任意创建。
- 角色停用后不参与有效授权；有用户绑定的自定义角色不可删除；内置角色由后端保护。
- 权限目录展示真实注册权限、模块、保护级别和关联角色；不伪造风险等级。
- 用户角色分配只能新增启用角色；已有停用角色可保留或解除，服务端最终校验。
- 角色写入、状态变化、删除与用户角色分配继续写入审计事件。
