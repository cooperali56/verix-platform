# VERIX Settings Capability Matrix

- 盘点日期：2026-12-07
- 仓库：`verix-platform` / `feat/frontend-v2`
- 基线：`4fd5d29`（Phase 02.1 Visual Enhancement）
- 依据：实际后端路由、Pydantic 模型、权限注册、前端现有路由与 API 封装
- 结论：个人设置 7 项可接入；系统设置覆盖配置、认证策略、审计、平台任务、调度、健康、版本；邮件/头像/简介/通知/API Token/存储/时区等未支持项不进入 UI

## 1. 盘点表

| 范围 | 能力 | 后端代码位置 | HTTP 方法/路径或实际机制 | 读写 | 权限/范围 | 现有前端入口 | 计划页面 | 实现状态 | 验收用例 |
|---|---|---|---|---|---|---|---|---|---|
| personal | 当前用户身份与有效权限 | `apps/backend/src/verix/modules/identity/api.py:157` | `GET /api/v1/identity/me` | R | 当前 Bearer 用户 | AuthProvider `/me` refresh | 个人设置 → 我的权限 | READY | P05-08 |
| personal | 个人资料读取/显示名称修改 | `identity/accounts_api.py:158`、`:162` | `GET/PUT /api/v1/identity/profile` | R/W | 当前用户；仅 `display_name` | 无 | 个人设置 → 个人资料 | READY | P05-02/03/04 |
| personal | 修改密码 | `identity/accounts_api.py:168` | `PUT /api/v1/identity/profile/password` | W | 当前用户 + 当前密码；新密码 ≥15 | 无 | 个人设置 → 账户安全 | READY | P05-05 |
| personal | 会话列表 | `identity/accounts_api.py:180` | `GET /api/v1/identity/profile/sessions` | R | 当前用户 | 无 | 个人设置 → 登录会话 | READY | P05-07 |
| personal | 撤销其他会话/指定会话 | `identity/accounts_api.py:186`、`:190` | `DELETE /profile/sessions`、`DELETE /profile/sessions/{id}` | W | 当前用户；不允许撤销当前会话 | 无 | 个人设置 → 登录会话 | READY | P05-07 |
| personal | 登录记录 | `identity/accounts_api.py:196` | `GET /api/v1/identity/profile/logins` | R | 当前用户 | 无 | 个人设置 → 登录会话 | READY | P05-09 |
| personal | 主题偏好（dark/light/system） | `design-system/theme.tsx`、`THEME_STORAGE_KEY` | 浏览器 localStorage；system 监听 `prefers-color-scheme` | R/W | 当前浏览器 | ThemeToggle / 个人设置 → 界面偏好 | EXISTING | P05-06 / ORBIT-PERSONAL-01 |
| personal | 邮箱/头像/简介 | 无对应字段/接口 | — | — | — | — | 不展示 | BLOCKED | P05-09 |
| personal | 通知偏好 / 个人 API Token | 无接口 | — | — | — | — | 不展示 | BLOCKED | P05-09 |
| personal | 语言/时区/密度个人偏好 | 仅有系统默认值，无个人接口 | — | — | — | — | 不展示 | BLOCKED | P05-06 |
| system | 系统配置读取 | `system/config_api.py:65` | `GET /api/v1/system/configuration` | R | `config:read` | 无 | 系统设置 → 系统参数/认证安全 | READY | P06-02/03 |
| system | 系统配置更新（5 个白名单键） | `system/config_api.py:75`、`system/configuration.py:91` | `PUT /api/v1/system/configuration` | W | `config:update` + 超级管理员；版本冲突 409，安全项确认 422 | 无 | 系统设置 → 系统参数/认证安全 | READY | P06-02/03 |
| system | 公开默认配置 | `system/config_api.py:42` | `GET /api/v1/system/defaults` | R | 公开 | 无 | 系统设置 → 系统信息 | READY | P06-08 |
| system | 平台/API 版本 | `system/config_api.py:55` | `GET /api/v1/system/version` | R | `system:read` | 无 | 系统设置 → 系统信息 | READY | P06-08 |
| system | 健康/依赖状态 | `system/api.py:74`、`health_router` | `GET /api/v1/system/health`、`/health/ready` | R | `system:read`（ready 公开） | 无 | 系统设置 → 运行状态 | READY | P06-07 |
| system | 审计目录 | `audit/api.py:85` | `GET /api/v1/audit/catalog` | R | `audit:read` | 无 | 系统设置 → 审计日志 | READY | P06-04 |
| system | 审计事件查询/详情 | `audit/api.py:94`、`:119` | `GET /audit/events`、`/audit/events/{id}` | R | `audit:read`；分页/筛选 | 无 | 系统设置 → 审计日志 | READY | P06-04 |
| system | 审计导出 | `audit/api.py:131` | `GET /audit/export` | R | `audit:export`；最多 1000 条 NDJSON | 无 | 系统设置 → 审计日志 | READY | P06-04 |
| system | 平台任务目录/列表/详情 | `tasks/api.py:124`、`:218`、`:287` | `GET /tasks/catalog`、`/tasks`、`/tasks/{id}` | R | `task:read` | 首页摘要（只读） | 系统设置 → 后台任务 | READY | P06-05 |
| system | 任务取消/重试 | `tasks/api.py:302`、`:327` | `POST /tasks/{id}/cancel`、`/retry` | W | `task:cancel` / `task:retry` | 无 | 系统设置 → 后台任务 | READY | P06-05 |
| system | 平台调度读取/更新 | `tasks/api.py:129`、`:136` | `GET /tasks/schedules`、`PUT /tasks/schedules/{kind}` | R/W | `task:read` / `task:schedule`；版本冲突 409 | 首页只读摘要 | 系统设置 → 调度管理 | READY | P06-06 |
| system | 任务服务状态 | `tasks/api.py:174` | `GET /tasks/status` | R | `task:read` | 无 | 系统设置 → 运行状态 | READY | P06-07 |
| system | 用户/角色/权限管理 | 已有 Phase 05/06 接口 | `/identity/users|roles|permissions` | R/W | `user:*`、`role:*`、`permission:read` | 有，三个 ModuleTabs | 保留系统设置 → 用户与权限 | EXISTING | REG-03 |
| system | 系统事件 SSE | `system/api.py:88` | `GET /system/events` | R | `system:read` | 无 | 不单独展示（健康页刷新即可） | EXCLUDED | — |
| system | 通知/存储/邮件/运维内部配置 | 无平台管理契约 | — | — | — | — | 不展示 | EXCLUDED | CAP-02/04 |
| business | 项目/测试资产/测试执行/AI | 各自业务模块 | 部分接口存在，但不属于本期 | — | — | 首页只读入口 | 不纳入本期 | EXCLUDED | CAP-02 |

## 2. 页面范围

### Phase 05 个人设置

- `/app/account?section=profile|security|preferences|sessions|access`
- 从右上角账号菜单进入；不增加全局侧栏入口。
- 真实字段：`username`、`display_name`、当前权限、当前会话、登录记录。
- 不展示：邮箱、头像上传、简介、语言、时区、密度、通知、Token。

### Phase 06 系统设置

- `/app/platform/general` 系统参数
- `/app/platform/security` 认证与安全（仅真实 `login_attempts`）
- `/app/platform/audit` 审计日志
- `/app/platform/tasks` 后台任务
- `/app/platform/schedule` 调度管理
- `/app/platform/health` 运行状态
- `/app/platform/about` 系统信息
- `/app/settings/users|roles|permissions` 保留用户与权限三个 Tab
- 左侧局部分类 + 右侧内容；权限按页面逐项过滤；系统设置本地分类不创建全局多级树。

## 3. 能力覆盖口径

- 可接入能力：个人资料（读写）、密码、主题、会话（读/撤销）、登录记录、有效权限；系统配置（读/写）、登录尝试策略、审计（目录/列表/详情/导出）、平台任务（目录/列表/详情/取消/重试）、调度（读/写）、健康/就绪、版本、公开默认配置、既有用户/角色/权限。
- 阻塞：邮箱/头像/简介/通知/个人 Token/个人语言时区密度（后端无字段或无接口）。
- 排除：项目、测试资产、测试执行、AI 业务；系统事件 SSE 不单独做页面。

## 4. 验收映射

| 能力 | 用例 |
|---|---|
| 个人资料/密码/会话 | P05-02/03/04/05/07 |
| 主题偏好 | P05-06 |
| 我的权限/登录记录 | P05-08/09 |
| 系统参数/认证策略 | P06-02/03 |
| 审计 | P06-04/11 |
| 平台任务/调度 | P06-05/06 |
| 健康/系统信息 | P06-07/08 |
| 直接 URL/API 越权 | P06-10 |
| 空/错/403/防重/主题/键盘 | COMMON-01..05 |
| 登录/首页/用户与权限回归 | REG-01..04 |
