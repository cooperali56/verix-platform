# VERIX Page Roadmap

状态：Phase 06；角色管理与权限管理已实现，等待人工验收。

| 阶段 | 页面/能力 | 状态 |
|---|---|---|
| Phase 00–02 | 清理、设计系统、登录与认证 | 已验收 |
| Phase 02.5 | Color System V2.1 | 已验收 |
| Phase 02.5.1 | 登录 Editorial 品牌区 | 已验收 |
| Phase 02.1 | Visual Enhancement / Color System V2.2 | 已实现 |
| Phase 05–06 | 平台设置中心：个人设置 + 系统设置 | 本批次 |
| Phase 03 | App Shell + 首页功能基线 | 已验收 |
| Phase 03.1–03.3 | Modern Workspace / Visual Refinement / Modular UI | 已验收 |
| Phase 04 | 设计系统 V2.3 基线固化 | 本批次 |
| Phase 05.1 | 用户与权限 / 用户管理 | 已实现，待验收 |
| Phase 05.1.1 | 全局导航 / 管理页视觉精修 | 已验收 |
| Phase 05.1.2 | Management UI Polish | 已验收 |
| Phase 06 | 角色管理 / 权限管理 / 用户角色联动 | 本批次 |
| 后续 | 项目、质量资产等 | 未授权；不得创建空壳路由 |

## Route map

| Route | Page | 备注 |
|---|---|---|
| `/` | redirect `/app` | — |
| `/login` | Login | 已验收，不修改 |
| `/recover` | 一次性凭据设置 | 用户管理配套，公开 |
| `/app` | Home | 真实项目/任务 |
| `/app/settings` | 重定向 `/app/settings/users` | `user:read` |
| `/app/settings/users` | 用户与权限 / 用户管理 | `user:read`；新建/编辑/角色/状态/重置按操作权限 |
| `/app/account` | 个人设置（隐藏全局入口） | 当前账号 |
| `/app/platform` | 系统设置 / 平台设置 | 登录；分类逐项权限 |
| `/app/platform/general` | 系统参数 | `config:read`（写入 `config:update`） |
| `/app/platform/security` | 认证与安全 | `config:read`（写入 `config:update`） |
| `/app/platform/audit` | 审计日志 | `audit:read`（导出 `audit:export`） |
| `/app/platform/tasks` | 后台任务 | `task:read`（取消/重试按操作权限） |
| `/app/platform/schedule` | 调度管理 | `task:read`（写入 `task:schedule`） |
| `/app/platform/health` | 运行状态 | `system:read`（任务状态需 `task:read`） |
| `/app/platform/about` | 系统信息 | `system:read` |
| `/app/settings/roles` | 用户与权限 / 角色管理 | `role:read`；新建/编辑/状态/删除按操作权限 |
| `/app/settings/permissions` | 用户与权限 / 权限管理 | `permission:read`；只读权限目录与关联角色 |
| `/design` | Design Playground | DEV only |
| `*` | NotFound | — |

## 未实现/不支持项

- 权限资源由后端注册，不在前端任意新建或删除；没有权限 CRUD。
- 删除用户、批量操作、导入导出：本阶段不做。
- 后端无密码明文设置接口；新建/重置使用一次性凭据，用户通过 `/recover` 设置密码。
- 无聚合用户统计接口；指标只展示分页 `total` 和当前页启用/停用数。
