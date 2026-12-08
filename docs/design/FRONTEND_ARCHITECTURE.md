# VERIX Frontend 2.0 Architecture Baseline

状态：Phase 05.1.2，基于 React 19 + Vite 8 + TypeScript 5.9 + React Router 7。

## 目录与边界

```text
apps/frontend/src/
  app/                 provider、router、error boundary
  design-system/       tokens、theme、公共组件
  layouts/auth-layout/ 登录/账户恢复布局
  layouts/app-shell/   登录后 App Shell、导航、用户菜单
  modules/auth/        会话、权限守卫、API
  modules/home/        个人工作台
  modules/users/       用户管理（Phase 05.1）
  pages/               login、recover、design playground、not-found
  shared/api/          Fetch 客户端、错误映射
  shared/hooks/        可取消资源 hook
  shared/lib/          通用工具
```

依赖方向：`app` 组装；页面/模块依赖 `design-system`、`shared` 和 auth；`design-system` 不依赖页面或业务模块。

## 路由

| 路径 | 说明 | 访问 |
|---|---|---|
| `/` | 重定向 `/app` | 公开 |
| `/login` | 登录（已验收，不再修改） | 公开 |
| `/recover` | 一次性凭据设置/恢复密码 | 公开 |
| `/app` | 正式首页 | 已登录 |
| `/app/settings` | 重定向 `/app/settings/users` | 已登录 + `user:read` |
| `/app/settings/users` | 用户与权限 / 用户管理 | `user:read` |
| `/app/settings/roles` | 用户与权限 / 角色管理 | `role:read` |
| `/app/settings/permissions` | 用户与权限 / 权限管理 | `permission:read` |
| `/app/account` | 个人设置（用户菜单，隐藏全局侧栏入口） | 当前登录用户 |
| `/app/platform/general` | 平台设置 / 系统参数 | `config:read`，写入 `config:update` |
| `/app/platform/security` | 平台设置 / 认证与安全 | `config:read`，写入 `config:update` |
| `/app/platform/audit` | 平台设置 / 审计日志 | `audit:read`，导出 `audit:export` |
| `/app/platform/tasks` | 平台设置 / 后台任务 | `task:read`，取消/重试按操作权限 |
| `/app/platform/schedule` | 平台设置 / 调度管理 | `task:read`，写入 `task:schedule` |
| `/app/platform/health` | 平台设置 / 运行状态 | `system:read`，任务状态需 `task:read` |
| `/app/platform/about` | 平台设置 / 系统信息 | `system:read` |
| `/design` | 开发预览 | 仅 DEV |
| `*` | NotFound | 公开 |

角色管理、权限管理均使用独立路由，并由 AccessWorkspacePage 统一组合；ModuleTabs 当前仅保留在测试/登记中，生产路由未使用。权限目录由后端注册并只读，角色授权由角色管理写入同一套 RBAC 表。

## 认证与权限

- Access Token 仅内存；刷新依赖同源 HttpOnly Cookie + CSRF。
- `RequireAuth` 做路由登录保护；`RequirePermission` 做页面权限守卫；后端始终最终授权。
- 导航统一来自 `layouts/app-shell/navigation.ts` 的 Navigation Registry：Global Navigation 只渲染一级模块；页面级分类由各工作区自行渲染（如 Access/System Console），ModuleTabs 当前非生产路径。均只登记已实现路由并过滤权限。
- `ModuleLayout`/`ModuleTabs` 已登记但当前生产未使用；全局只允许一个模块高亮，模块内页面高亮由页面自己维护；面包屑由真实路由推导。
- 用户管理使用 `ManagementPage` 模式：业务标题 + MetricOverview + DataToolbar + DataTable + Pagination；模块入口为“用户与权限”，页面内不再渲染模块页头。
- 角色管理使用 `role:create/update/delete`；权限目录使用 `permission:read`；用户角色分配继续使用 `user:assign`。
- 权限目录允许按模块/保护级别筛选并反查关联角色，不允许在页面创建任意权限码。
- 用户管理所有操作按 `user:create` / `user:update` / `user:assign` / `user:status` / `user:reset-password` 条件渲染并接受后端 403。

## 数据层

- 原生 Fetch + OpenAPI 生成类型；`useApiResource` 负责取消、重试和加载/错误状态。
- 用户管理使用真实 `GET/POST/PUT /identity/users`、`PUT /identity/users/{id}/password-reset`、`GET /identity/roles`、`PUT /identity/members/{id}/roles|status`。
- 角色管理使用 `GET/POST/PUT/DELETE /identity/roles`、`PUT /identity/roles/{id}/status`、`GET /identity/roles/{id}/users`。
- 权限目录使用 `GET /identity/permissions` 与 `GET /identity/permissions/{code}`；权限码来自后端注册的 `Permission` 目录。
- 个人设置使用 `/identity/profile`、`/profile/password`、`/profile/sessions`、`/profile/logins`、`/identity/me`。
- 平台设置使用 `/system/configuration`、`/system/version`、`/system/defaults`、`/system/health`、`/audit/*`、`/tasks/*`。
- 一次性凭据：浏览器生成 32 字节 CSPRNG 原码，只提交 SHA-256 摘要；原码仅显示一次，不持久化、不写日志。
- 角色列表使用服务端搜索、状态/类型筛选和分页；权限目录使用服务端注册目录与客户端分页。
- 角色创建/编辑/授权/状态/删除均在服务端事务内执行并记录审计；停用角色立即退出有效权限计算。

## 开发与发布

- `make check`、`make test`、`make test-e2e`、`make visual`、`pnpm build`。
- 视觉基线在 `apps/frontend/e2e/visual-baselines/darwin/`；开发预览 `/design` 不进入生产构建。
- 独立集成栈验证真实登录、用户数据和权限；清理临时资源。
