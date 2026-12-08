# 用户与权限能力映射（ORBIT-ACCESS-01）

日期：2026-12-08
页面：Page 03 / 用户与权限统一工作空间
范围：只整合用户、角色、权限三个既有管理视图；不新增权限点、认证、RBAC 模型或其他业务页面。

状态：READY / EXISTING / PARTIAL / BLOCKED / EXCLUDED / UNKNOWN。仅以当前仓库与 OpenAPI 为准。

## 1. Page Brief

| 项 | 内容 |
|---|---|
| 页面 | 用户与权限（Unified RBAC Workspace） |
| 类型 | Data Workspace + Permission Explorer |
| 用户任务 | 查询账号、角色、权限；新建/编辑/启停账号；分配角色；配置角色权限；查看关联关系 |
| 现状 | 三个独立页面：`/app/settings/users`、`/roles`、`/permissions`，均有独立页头、指标、列表、抽屉与操作 |
| 边界 | 复用现有 RBAC API、权限点、安全规则、审计；不重建后端，不开发项目/测试业务 |
| 目标 | 一壳三视图、真实摘要、列表+右侧检查器、关联定位、减少跳转与重复标题 |
| 非目标 | 新增权限、批量操作（契约未支持）、按用户的有效权限聚合（后端未提供）、个人/系统设置改造 |

## 2. 能力映射

| 能力 | API / 服务 | 权限点 | 数据来源 | 前端入口 | 状态 | 验收证据 |
|---|---|---|---|---|---|---|
| 用户列表/搜索/状态筛选/分页 | `GET /identity/users` | `user:read` | `Page_UserDetails_` 真实分页；`q`、`enabled`、`limit`、`offset` | 用户视图 | EXISTING | 既有 E2E + 本页 |
| 用户总数/启用数摘要 | 同上的过滤 `total`（`limit=1`） | `user:read` | 服务端全量 `total`，不是分页条数 | 顶部摘要 | READY（本批新增统计读取） | 能力矩阵 + E2E 请求断言 |
| 用户详情 | `GET /identity/users/{id}` | `user:read` | 账号、显示名、编号、状态、角色 ID | 右侧检查器 | EXISTING | 面板测试 |
| 用户登录记录 | `GET /identity/users/{id}/logins` | `user:read` | 最近登录记录；不展示敏感来源字段 | 检查器 | EXISTING | 面板测试 |
| 用户有效权限 | 无按用户聚合接口 | — | 后端仅在请求时裁决；当前会话 `user.permissions` 只代表自己 | — | BLOCKED | 不推断角色并集，检查器不展示“有效权限汇总” |
| 新建/编辑用户 | `POST/PUT /identity/users` | `user:create` / `user:update` | 真实用户字段；一次性凭据摘要 | 用户视图抽屉 | EXISTING | 原有 E2E |
| 角色分配 | `PUT /identity/members/{id}/roles` | `user:assign` | 全量角色目录；当前账号不可自改 | 用户视图抽屉 | EXISTING | 原有 E2E |
| 启停用户 | `PUT /identity/members/{id}/status` | `user:status` | 服务端保护最后管理员/自身 | 行操作 + 确认 | EXISTING | 原有 E2E + 409 |
| 重置密码 | `PUT /identity/users/{id}/password-reset` | `user:reset-password` | 客户端 CSPRNG 原码 + SHA-256 摘要；原码只显示一次 | 行操作 + 凭据抽屉 | EXISTING | 原有 E2E |
| 角色列表/搜索/状态/类型/分页 | `GET /identity/roles` | `role:read` | `RoleCatalog` + 全量 `stats` | 角色视图 | EXISTING | 原有 E2E |
| 角色统计 | 同上 `stats` | `role:read` | 服务端全量 total/enabled/builtin | 顶部摘要 | READY（复用 stats） | 能力矩阵 + 摘要 |
| 角色详情/关联用户 | `GET /identity/roles/{id}/users` | `role:read` + `user:read` | 真实成员列表 | 右侧检查器 | EXISTING | 面板测试 |
| 角色新建/编辑/权限配置 | `POST/PUT /identity/roles` | `role:create` / `role:update` | 角色标识、显示名、描述、权限码数组；内置只读 | 角色视图抽屉 | EXISTING | 原有 E2E |
| 角色启停/删除 | `PUT /identity/roles/{id}/status`、`DELETE /identity/roles/{id}` | `role:update` / `role:delete` | 服务端保护内置/绑定角色 | 行操作 + 确认 | EXISTING | 原有 E2E + 409 |
| 权限目录/搜索/模块/级别 | `GET /identity/permissions` | `permission:read` | 真实注册权限、受保护标记、角色数 | 权限视图 | EXISTING | 原有 E2E |
| 权限详情/关联角色 | `GET /identity/permissions/{code}` | `permission:read` | 真实角色列表 | 右侧检查器 | EXISTING | 面板测试 |
| 权限只读/复制标识 | 前端复制 `code` | `permission:read` | 目录只读；无任意新建权限入口 | 检查器 | READY（复制为本批新增） | E2E |
| 一壳三视图/深链接 | React Router `/app/settings/{users,roles,permissions}` | 各视图权限 | 既有路由 | 统一工作区 | READY（本批改造） | 路由/键盘 E2E |
| 跨视图关联定位 | 前端导航 + 目标视图搜索 + autoSelect | 目标视图权限 | 角色成员/权限关联角色/用户角色真实数据 | 检查器关系按钮 | READY | `?q=&focus=1` 定位并自动选中首条；来源查询/分页/选中/滚动按用户恢复 |
| 审计 | 既有后端审计 | 既有权限 | 写操作审计由后端记录 | 不新增入口 | EXISTING | 后端既有 |

## 3. 统计口径

- 用户摘要：分别请求 `GET /identity/users?limit=1&offset=0` 与 `enabled=true` 的 `total`，代表服务端全量，不是当前页条数。
- 角色摘要：直接使用 `GET /identity/roles` 返回的 `stats.total/enabled/builtin`，与角色列表同口径。
- 权限摘要：`GET /identity/permissions` 返回的完整目录长度与 `protected` 数量，目录不分页。
- 任一接口失败时该摘要显示不可用/重试，不用 0 或分页条数冒充。
- 当前账号无对应 `read` 权限时隐藏该视图及摘要；服务端鉴权不因前端隐藏而放宽。

## 4. 安全与一致性

- 所有列表、详情、摘要、写操作继续经 `apiClient` 与现有权限校验；不新增 API、权限码或绕过 CSRF。
- 新建/重置密码只提交 SHA-256 摘要，原码仅显示一次；不写日志、存储或 URL。
- 内置角色、当前账号、最后管理员、已绑定角色保护继续由服务端强制；UI 只提供解释性禁用。
- 有效权限不以前端角色并集推断；后端未提供按用户聚合，保持 BLOCKED 并在检查器中不展示假汇总。
- 角色/权限变更后刷新列表与检查器；写操作防重复、失败保留输入、Toast 仅在真实成功后出现。

## 5. 已知限制

1. 无按用户有效权限聚合接口，无法实现 Demo 的“有效权限”列表。
2. 无全局批量操作/任意权限创建接口，本页不提供。
3. 跨视图定位依赖目标列表搜索并使用 `q+focus` 自动选中首条；若搜索命中多条，首条未必是唯一期望项，仍需用户选择。
4. 现有三页的筛选/分页状态暂不写入 URL；切换视图会重建视图状态（后续可提升为 query 参数）。
5. 真实账号联调依赖可用 dev 账号；当前 dev `identity_users` 为空时使用真实形状 fixture 验证。
## 6. 本批实现结论

- `/app/settings/users|roles|permissions` 统一由 `AccessWorkspacePage` 渲染；`/app/settings` 按权限跳转首个可用视图，旧深链接保持。
- 摘要：用户 `limit=1` 全量 total（启用另取一次）、角色 `RoleCatalog.stats`、权限完整目录；E2E 用 `total=45 / 当前页 1` 证明不是分页条数。
- 列表行可选择并联动右侧 Inspector；用户/角色/权限详情沿用原详情接口。关联跳转使用 `?q=&focus=1` 自动选中目标首条。
- 原有新建/编辑/启停/删除/角色分配/权限配置/重置密码、安全保护、审计均由原实现承接；后端无改动。
- 按用户有效权限集合仍 BLOCKED（无接口，不推断角色并集）；批量/导入导出不提供。
- 来源页查询/筛选/分页/选中/滚动写入按用户分键的 sessionStorage；浏览器返回恢复（不含令牌/凭据）。目标关联使用 `q+focus` 自动选中首条。
