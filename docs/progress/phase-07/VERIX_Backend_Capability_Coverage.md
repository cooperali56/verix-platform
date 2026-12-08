# VERIX 后端能力覆盖矩阵

日期：2026-12-08
范围：`apps/backend/src/verix` 的 modules、OpenAPI、权限点、前端 API 调用、页面入口、测试。
状态：READY / IMPROVE / MISSING / DUPLICATE / BLOCKED / EXCLUDED。
原则：后端能力不等于前端已接入；接口存在不等于闭环。

## 1. 规模与模块

| 项 | 实际值 | 证据 |
|---|---|---|
| 后端模块 | identity、audit、tasks、projects、system | `main.py:244-315` 模块清单 |
| Python 文件 / LOC | 69 / 5,765 | `find` + `wc` |
| OpenAPI 路径 | 44 | `src/api/generated/schema.d.ts` |
| OpenAPI 操作 | 56（GET 32、POST 10、PUT 10、DELETE 4） | 同上 |
| 权限点 | 24（`Permission` 枚举不含 `SUPER_ADMIN` 角色常量） | `identity/permissions.py` |
| 内置角色 | super-admin / role-admin / system-viewer | `main.py:250-305` |
| Worker/Beat | Celery 维护任务注册 | `modules/tasks/registry.py` |
| 审计快照 | 敏感字段与自由文本脱敏 | `modules/audit/service.py` |

## 2. 能力覆盖总表

| 能力 | API / 服务 | 权限点 | 前端入口 | 测试/证据 | 状态 | 问题 |
|---|---|---|---|---|---|---|
| 登录 | `POST /identity/login` | 匿名 | `/login` | `login.spec.ts`、`identity` tests | READY | 真实账号全链路未在本次执行 |
| 刷新/退出 | `POST /identity/refresh`、`/logout` | Cookie/CSRF | AuthProvider | `auth-session.test.ts`、E2E | READY | — |
| 当前身份 | refresh 返回 user；`GET /identity/me` | 当前 token | 全应用 | auth session | READY | `/me` 本身未被前端调用（refresh 已返回） |
| 用户列表/详情 | `GET /identity/users`、`/{id}` | `user:read` | Access 用户 | Access E2E、backend tests | READY | — |
| 用户创建/编辑 | `POST /identity/users`、`PUT /{id}` | `user:create`/`user:update` | Access 用户抽屉 | Access E2E | READY | 真实账号/一次性凭据未复验 |
| 用户启停/角色分配 | `PUT /identity/members/{id}/status`、`/roles` | `user:status`/`user:assign` | Access | Access E2E | READY | 服务端保护最后管理员 |
| 用户重置密码 | `PUT /identity/users/{id}/password-reset` | `user:reset-password` | Access | Access E2E | READY | 原码只显示一次 |
| 用户登录记录 | `GET /identity/users/{id}/logins` | `user:read` | Access 详情 | Access E2E | READY | 敏感来源字段未展示 |
| 角色列表/详情/关联用户 | `GET /identity/roles`、`/{id}/users`、`/{id}` | `role:read` | Access 角色 | Access E2E | READY | `GET /roles/{id}` 未直接调用 |
| 角色创建/编辑/状态/删除 | `POST/PUT/DELETE /identity/roles*` | `role:create/update/delete` | Access 角色 | Access E2E | READY | 内置/绑定保护 |
| 权限目录/详情 | `GET /identity/permissions`、`/{code}` | `permission:read` | Access 权限 | Access E2E | READY | — |
| 个人资料 | `GET/PUT /identity/profile` | 当前用户 | `/app/account` | Account E2E | READY | 无邮箱/头像字段 |
| 修改密码 | `PUT /identity/profile/password` | 当前用户 | Account 安全 | Account E2E | READY | 15–1024，前端/后端一致 |
| 会话列表/撤销 | `GET/DELETE /identity/profile/sessions*` | 当前用户 | Account 会话 | Account E2E | READY | 当前会话不可撤销 |
| 个人登录记录 | `GET /identity/profile/logins` | 当前用户 | Account 会话 | Account E2E | READY | 无设备/IP |
| 审计目录/列表/详情 | `GET /audit/catalog`、`/events`、`/{id}` | `audit:read` | 平台审计 | `settings.spec.ts`、backend | READY | 列表自由文本搜索无后端 `q` |
| 审计导出 | `GET /audit/export` | `audit:export` | 平台审计 | 代码/页面，未专项 E2E | READY | 上限 1000；导出写审计 |
| 平台配置读取 | `GET /system/configuration` | `config:read` | 平台系统参数/安全 | 平台 E2E | READY | 白名单 5 键 |
| 平台配置更新 | `PUT /system/configuration` | `config:update` **+ 后端 super_admin** | 平台系统参数/安全 | `settings.spec.ts` 409/保存 | IMPROVE | 前端只看 config:update，非超管会 403 |
| 健康检查 | `GET /system/health` | `system:read` | 平台运行状态/首页 | 平台 E2E | READY | 仅当前状态，无历史指标 |
| 版本/公开默认 | `GET /system/version`、`/defaults` | version: system:read；defaults 公开 | 平台系统信息 | 平台 E2E | READY | 默认值未被全局消费 |
| 任务目录/列表/详情 | `GET /tasks/catalog`、`/tasks`、`/{id}` | `task:read` | 平台后台任务 | 平台 E2E | READY | `taskCatalog` 前端封装未被调用；kind 标签硬编码 |
| 任务取消/重试 | `POST /tasks/{id}/cancel|retry` | `task:cancel`/`task:retry` | 平台任务/Inspector | 平台 E2E | READY | 状态机由后端裁决 |
| 任务状态 | `GET /tasks/status` | `task:read` | 平台运行状态 | 平台 E2E | READY | Worker/Beat/Broker/Redis/队列 |
| 调度列表/更新 | `GET/PUT /tasks/schedules*` | `task:read`/`task:schedule` | 平台调度 | 平台 E2E | READY | 只能更新已有 kind；无创建/删除 |
| 任务提交 | `POST /tasks` | `task:submit` | **无前端入口** | 后端 API | MISSING（能力存在/未接） | 不应在页面伪造；记录为未闭环 |
| 任务 SSE | `GET /tasks/events` | `task:read` | 无订阅 | 后端 API | MISSING（前端） | 前端靠手动刷新 |
| 系统 SSE | `GET /system/events` | `system:read` | 无订阅 | 后端 API | MISSING（前端） | 无实时系统通知 |
| 项目列表 | `GET /projects` | `project:read` | Home 概览计数 | `home` tests/E2E | READY | 无项目业务页 |
| 项目创建/详情 | `POST /projects`、`GET /{id}` | `project:create`/read | **无前端页面** | backend tests | EXCLUDED（业务边界） | 不进入本阶段 |
| 前端资产权限 | `frontend_asset:read` | 权限点 | **无 API/页面** | 源码 | EXCLUDED/UNUSED | 权限目录存在但无能力 |
| 模块清单/Import Linter | `module_manifest.py`、`pyproject` | — | 后端 | 12 contracts kept | READY | — |

## 3. 权限与安全

- 24 个权限点；写操作均由 `Rbac.mutation`/`require` 执行；任务写操作还要求 `task:read`；审计导出额外要求 `audit:export`。
- 配置更新在 `main.py:118-131` 额外要求 `actor.access.super_admin`；前端 `config-section.tsx` 只用 `config:update` 判断可编辑/可保存。
- 审计脱敏：`audit/service.py` 对 password/token/cookie/apikey/secret/authorization/signingkey 及 name/display_name/platform_name 置 `[REDACTED]`。
- 审计导出写 `EXPORT` 审计事件，最多 1000 条，NDJSON，`Cache-Control: no-store`。
- 配置 `public_defaults` 公开只读；`/system/version` 需要 `system:read`；不暴露环境变量/连接串。
- API 安全：同源 base URL、CSRF header、Bearer 内存 token、refresh cookie；前端没有 localStorage token。
- 配置 `login_attempts` 上限 5（注册表）；前端以服务端定义渲染范围。
- 真实账号/多服务权限边界未在本次全量复验；E2E 多为真实形状 fixture。

## 4. 前端未接/未闭环

1. **配置默认值未消费**：`default_theme/default_locale/default_density/platform_name` 仅 `/about` 展示；ThemeProvider 默认 dark，语言/密度无应用逻辑，`platform_name` 未用于品牌。配置“保存后立即生效”只对后端缓存/读到新值成立，对应用默认体验不成立。
2. **task submit**：后端 `POST /tasks` + `task:submit` 权限存在，前端没有创建任务入口；任务页只读/取消/重试。
3. **SSE**：`/tasks/events`、`/system/events` 后端存在，前端没有 EventSource 订阅；页面靠刷新。
4. **项目**：项目列表只用于首页计数；没有项目列表/创建页面（业务边界，EXCLUDED，但不要宣称平台全覆盖）。
5. **frontend_asset:read**：只有权限/种子角色，无 API、无页面；属于遗留权限。
6. **角色详情**：`GET /identity/roles/{id}` 后端存在，前端用角色列表/编辑代替；非当前阻断。
7. **审计检索**：后端只支持 category/outcome/actor_id/module/action/start/end 精确筛选，无统一 `q`；前端“搜索动作”实际是 exact action 输入，不是 Demo 的自由文本。
8. **任务目录**：`taskCatalog` 封装无调用；`TASK_KIND_LABELS` 是前端硬编码，后端新增 registry kind 会显示原 kind。
9. **任务日志**：详情只有 `result/attempts`，无独立日志 API；不伪造日志。
10. **指标历史**：无历史采样 API，运行状态不展示趋势；不允许用假数据填充。

## 5. 测试与验证

- 后端测试：33 passed；模块覆盖见 `apps/backend/tests/`（api/resources/config/identity/projects/events/communication/module manifest）。
- 后端静态：Ruff check/format、Pyright 0、Import Linter 12 kept。
- 后端覆盖率：57% line（3027 statements / 1722 covered）；低于测试规范 80% 初始目标。
- 前端 E2E 已覆盖：登录、RBAC、用户/角色/权限、个人设置、系统设置（含配置保存/409/安全确认、审计/任务/调度/健康/信息、axe）；真实账号 E2E 3 项因环境跳过。
- 未执行：Compose 集成探针（`scripts/quality/ci.sh`）、安全扫描（Gitleaks/Trivy/pip-audit/pnpm audit）、Alembic 迁移检查、OpenAPI 类型再生差异。
- 因此“后端能力覆盖”结论只覆盖当前单测/静态/页面 fixture；真实 PostgreSQL/Redis/RabbitMQ、网关与账号链路仍需 07.5/07.6 验证。

## 6. 统计口径（避免误读）

- 权限点数 = `Permission` 枚举 24 个；`SUPER_ADMIN` 是角色常量，不计权限。
- OpenAPI 路径/操作数来自生成的 `schema.d.ts`，不是路由源码估算。
- 审计 total 是服务端过滤后的总数；导出最多 1000 条，不承诺全量。
- 任务进度来自后端 `progress`；没有日志/历史采样不推算。
- 配置版本来自服务端；409 不是“成功”，UI 保留草稿。
- 项目能力标记 EXCLUDED，不代表平台基础缺失；只是本阶段不建设。
