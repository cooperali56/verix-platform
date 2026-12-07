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
| `/design` | 开发预览 | 仅 DEV |
| `*` | NotFound | 公开 |

角色管理、权限管理页面尚未实现，不注册空壳路由。

## 认证与权限

- Access Token 仅内存；刷新依赖同源 HttpOnly Cookie + CSRF。
- `RequireAuth` 做路由登录保护；`RequirePermission` 做页面权限守卫；后端始终最终授权。
- 导航统一来自 `layouts/app-shell/navigation.ts` 的 Navigation Registry：Global Navigation 只渲染一级模块；ModuleTabs 只渲染当前模块的页面。均只登记已实现路由并过滤权限。
- `ModuleLayout` 包裹模块页面并渲染 `ModuleTabs`；全局只允许一个模块高亮，模块内只允许一个页面高亮；面包屑由真实路由推导。
- 用户管理使用 `ManagementPage` 模式：业务标题 + MetricOverview + DataToolbar + DataTable + Pagination；模块入口为“用户与权限”，页面内不再渲染模块页头。
- 用户管理所有操作按 `user:create` / `user:update` / `user:assign` / `user:status` / `user:reset-password` 条件渲染并接受后端 403。

## 数据层

- 原生 Fetch + OpenAPI 生成类型；`useApiResource` 负责取消、重试和加载/错误状态。
- 用户管理使用真实 `GET/POST/PUT /identity/users`、`PUT /identity/users/{id}/password-reset`、`GET /identity/roles`、`PUT /identity/members/{id}/roles|status`。
- 一次性凭据：浏览器生成 32 字节 CSPRNG 原码，只提交 SHA-256 摘要；原码仅显示一次，不持久化、不写日志。
- 无后端聚合统计接口；指标使用分页返回的真实 `total` 与当前页数据，并标注“当前页”。

## 开发与发布

- `make check`、`make test`、`make test-e2e`、`make visual`、`pnpm build`。
- 视觉基线在 `apps/frontend/e2e/visual-baselines/darwin/`；开发预览 `/design` 不进入生产构建。
- 独立集成栈验证真实登录、用户数据和权限；清理临时资源。
