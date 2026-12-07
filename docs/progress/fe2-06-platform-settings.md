# FE2-06S · 系统设置

- 状态：**已实施，待人工验收**
- 入口：左侧全局导航 → 系统设置 → 平台设置
- 分类路由：`/app/platform/{general|security|audit|tasks|schedule|health|about}`
- 保留：`/app/settings/users|roles|permissions` 用户与权限三个 Tab
- 依据：[Settings Capability Matrix](settings-capability-matrix.md)

## 页面与真实接口

| 分类 | 后端接口 | 功能 | 权限 |
|---|---|---|---|
| 系统参数 | `GET/PUT /system/configuration` | 平台名称、默认主题/语言/密度；版本冲突 409；失败保留草稿 | `config:read` / `config:update` |
| 认证与安全 | 同上，`login_attempts` | 真实登录失败阈值；变更二次确认；`confirm_security=true` | `config:read` / `config:update` |
| 审计日志 | `GET /audit/catalog`、`/audit/events`、`/audit/events/{id}`、`/audit/export` | 分类/结果/模块/动作筛选、分页、详情、NDJSON 导出 | `audit:read` / `audit:export` |
| 后台任务 | `GET /tasks/catalog`、`/tasks`、`/tasks/{id}`、`POST cancel/retry` | 平台维护/健康任务、状态、详情、尝试记录、取消/重试 | `task:read` / `task:cancel` / `task:retry` |
| 调度管理 | `GET /tasks/schedules`、`PUT /tasks/schedules/{kind}` | 真实间隔、启停、下次运行、版本冲突 | `task:read` / `task:schedule` |
| 运行状态 | `GET /system/health`、`GET /tasks/status` | 依赖健康、Worker/Beat/Broker/Redis、队列积压 | `system:read` / `task:read` |
| 系统信息 | `GET /system/version`、`GET /system/defaults` | 平台/API 版本、公开默认信息 | `system:read` |

## 页面结构

- 全局侧栏仍只有一级「平台设置」；页面内部使用左侧局部分类 + 右侧内容，不创建树形下拉。
- 用户与权限原入口及三个 Tab 保留；未合并/重命名。
- 所有分类从 Navigation Registry 注册并按真实权限过滤；直接 URL 由 `RequirePermission` + 服务端双重约束。
- 配置写入使用版本号和 `confirm_security`；任务/调度写操作有确认和防重复提交。
- 所有页面覆盖 loading、empty、error、403；写入失败保留输入。
- 配置、调度、审计、任务、健康均使用真实接口，不使用静态计数。

## 验证

- E2E：平台分类、系统参数写入、安全阈值确认、审计详情、任务详情、调度、健康、系统信息、权限过滤、axe。
- 真实集成：`users-real` 通过真实管理员登录后保存资料、修改并恢复平台名称、访问审计/任务/调度/健康/系统信息；RBAC、审计、任务、配置、项目探针通过。
- 视觉：13 张设置截图，覆盖个人资料/安全/偏好/会话/权限、系统参数深浅、审计、任务、调度、健康、信息。
- 命令结果见 [验收清单](fe2-05-06-acceptance.md)。

## 未实现 / 阻塞

- 通知、存储、邮件、运维内部配置：无平台管理契约，不展示。
- 系统事件 SSE：真实存在，但不单独建立页面，运行状态使用轮询刷新；矩阵标记 EXCLUDED。
- 多因素认证、恢复码、会话策略个人项：无契约，不展示。
- 项目、测试业务、AI 能力：明确不进入本期。

**Phase 06 结论：PASS（矩阵中可接入的 13 个系统能力全部映射；阻塞项未造假）。**
