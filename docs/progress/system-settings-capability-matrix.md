# 系统设置能力矩阵（ORBIT-SYSTEM-01）

日期：2026-12-08
页面：System Console `/app/platform`
入口：全局侧栏「系统设置」；用户与权限保持独立 `/app/settings/*`，个人设置仍由头像菜单进入。
范围：仅接入现有平台管理 API、权限与安全机制；不新增后端接口、数据表、权限点、监控采集或调度框架。

状态：READY / EXISTING / PARTIAL / BLOCKED / EXCLUDED / UNKNOWN。仅以当前仓库、OpenAPI 与后端源码为准。

## 1. 全量能力盘点

| 分类 | 功能 | 后端文件:行 | 实际 API/机制 | 数据来源及统计口径 | 读写/权限 | 生效及审计 | 现有入口 | 目标入口 | 状态 | 验收用例及证据 |
|---|---|---|---|---|---|---|---|---|---|---|
| 运行状态 | 健康检查/依赖 | `system/api.py:74` | `GET /system/health` | `Readiness.status` + PostgreSQL/Redis/RabbitMQ 布尔值 | R / `system:read` | 实时读取；不写 | 有 health 页 | 运行状态 | READY | S13 |
| 运行状态 | 任务服务状态 | `tasks/api.py:174` | `GET /tasks/status` | Worker/Beat/Broker/Redis 布尔值 + 队列积压 | R / `task:read` | 实时读取；不写 | 有 health 页 | 运行状态 | READY | S13 |
| 运行状态 | 指标趋势/历史采样 | 无历史指标 API | — | 仅有当前布尔/队列状态 | — | — | — | 不展示趋势 | PARTIAL（无历史数据） | S14 N/A |
| 系统参数 | 白名单配置读取 | `system/config_api.py:65`；`registry.py` | `GET /system/configuration` | `version/values/definitions`；白名单 5 键 | R / `config:read` | 保存后立即生效（缓存失效） | general 页 | 系统参数 | READY | S04 |
| 系统参数 | 白名单配置更新 | `system/config_api.py:75`；`configuration.py:100` | `PUT /system/configuration` | `version` 乐观锁；`changes` 仅白名单；409 冲突 | W / `config:update` | 服务端校验 + 审计 `system.config.update` | general 页 | 系统参数 | READY | S05/S06 |
| 认证与安全 | 登录失败阈值 | `system/config_api.py:75`；`registry.py` | 同上 `login_attempts` | 整数白名单；安全组 | W / `config:update` | 需 `confirm_security`；审计 | security 页 | 认证与安全 | READY | S07 |
| 认证与安全 | 其他认证策略（MFA/会话时长等） | 无契约 | — | — | — | — | 不展示 | 不新增 | BLOCKED | S07 范围 |
| 审计日志 | 目录/筛选/分页 | `audit/api.py:85,94` | `GET /audit/catalog`、`GET /audit/events` | 服务端 category/outcome/module/action/时间/分页 | R / `audit:read` | 只读 | audit 页 | 审计日志 | READY | S08 |
| 审计日志 | 事件详情 | `audit/api.py:119` | `GET /audit/events/{id}` | 已脱敏事件详情 | R / `audit:read` | 只读 | audit 页 | 审计日志 | READY | S08/S09 |
| 审计日志 | 导出 | `audit/api.py:131` | `GET /audit/export` | NDJSON，最多 1000 条 | R / `audit:export` | 只读 | audit 页 | 审计日志 | READY | S08 |
| 审计日志 | 修改/删除审计 | 无契约 | — | — | — | — | 不提供 | 不提供 | EXCLUDED | S09 |
| 后台任务 | 任务目录/列表 | `tasks/api.py:124,218` | `GET /tasks/catalog`、`GET /tasks` | 平台维护任务；状态/分页 | R / `task:read` | 只读 | tasks 页 | 后台任务 | READY | S10 |
| 后台任务 | 任务详情/尝试 | `tasks/api.py:287` | `GET /tasks/{id}` | `progress/result/attempts/error_code` | R / `task:read` | 只读 | tasks 页 | 后台任务 | READY | S10 |
| 后台任务 | 日志查看 | 无独立日志 API；详情仅有 result/attempts | — | 不伪造日志 | R / `task:read` | — | 任务详情展示结果/尝试 | PARTIAL（无独立日志） | S10 |
| 后台任务 | 取消 | `tasks/api.py:302` | `POST /tasks/{id}/cancel` | 后端状态机 | W / `task:cancel` | 审计 | tasks 页 | 后台任务 | READY | S11 |
| 后台任务 | 重试 | `tasks/api.py:327` | `POST /tasks/{id}/retry` | 后端状态机 | W / `task:retry` | 审计 | tasks 页 | 后台任务 | READY | S11 |
| 调度管理 | 调度列表 | `tasks/api.py:129` | `GET /tasks/schedules` | kind/enabled/interval/version/next_run_at | R / `task:read` | 只读 | schedule 页 | 调度管理 | READY | S12 |
| 调度管理 | 启停/间隔更新 | `tasks/api.py:136` | `PUT /tasks/schedules/{kind}` | version 乐观锁；服务端 next_run_at | W / `task:schedule` | 审计；不浏览器计算下次时间 | schedule 页 | 调度管理 | READY | S12 |
| 调度管理 | 新建/删除调度 | 无契约 | — | — | — | — | 不提供 | 不提供 | BLOCKED | S12 |
| 系统信息 | 版本/API 版本 | `system/config_api.py:55` | `GET /system/version` | 版本元数据 | R / `system:read` | 只读 | about 页 | 系统信息 | READY | S15 |
| 系统信息 | 公开默认配置 | `system/config_api.py:42` | `GET /system/defaults` | 平台名/默认主题/语言/密度/版本 | R / 公开 | 只读；无凭证/路径 | about 页 | 系统信息 | READY | S15 |
| 系统事件 | SSE 推送 | `system/api.py:88` | `GET /system/events` | 事件流 | R / `system:read` | 不单独建页 | 不使用 | 不单独展示 | EXCLUDED | 健康页刷新 |
| 用户与权限 | RBAC 管理 | 既有 `/identity/*` | 独立 `/app/settings/*` | 用户/角色/权限 | R/W | 既有 | 独立入口 | 保留 | EXISTING | S03/S24 |
| 内部运维 | 环境变量/连接串/内部路径 | 无公开契约 | — | — | — | — | 不提供 | 不提供 | EXCLUDED | S15 |

## 2. 目标分类与布局

| 分类 | 模式 | 说明 |
|---|---|---|
| 运行状态 | 监控 Bento | 健康 + 依赖 + 任务服务 + 最近审计事件 + 授权快捷入口；无历史采样不画趋势 |
| 系统参数 | 配置 | 白名单表单、原值→新值差异、版本冲突、未保存保护、保存确认 |
| 认证与安全 | 配置 | 登录失败阈值，高影响确认、服务端 `confirm_security`、审计 |
| 审计日志 | 数据 | 服务端筛选分页 + 右侧详情（Drawer Inspector）、只读、按权限导出 |
| 后台任务 | 数据 | 平台任务列表 + 详情/尝试/结果，取消/重试按服务端状态机和权限 |
| 调度管理 | 数据 | 真实 interval/version/next_run_at，启停/间隔更新，服务端下次执行 |
| 系统信息 | 信息 | 版本/API 版本/公开默认配置；不展示环境变量、连接串、内部路径 |

## 3. 统计口径与状态

- 健康：`ready` 才显示可用；依赖/服务未知或错误分别显示，不将未知标为正常。
- 任务进度：后端 `progress`；尝试记录来自 `attempts`；无独立日志不伪造日志文本。
- 调度下次执行：直接展示服务端 `next_run_at`，不在浏览器计算 cron。
- 配置：显示服务端 `version`；保存提交原 version；409 保留草稿并提示刷新。配置缓存失效后立即生效，后端审计 `system.config.update`。
- 审计：列表总数来自服务端分页 `total`；导出最多 1000 条 NDJSON；敏感字段按服务端模型/UI 脱敏。
- 信息：仅公开版本/默认值；不展示内部拓扑。

## 4. 权限与安全

- 页面按 `config:read`、`audit:read`、`task:read`、`system:read` 过滤分类；直接 URL 由 `RequirePermission` 与服务端共同保护。
- 写操作按 `config:update`、`audit:export`、`task:cancel`、`task:retry`、`task:schedule` 显示/禁用；服务端最终裁决。
- 审计只读；无删除/修改入口。配置高影响 `login_attempts` 需要确认并提交 `confirm_security`。
- 直接请求/越权测试沿用既有后端 RBAC；本页不新增权限点。

## 5. 已知限制

1. 无历史指标 API，运行状态不展示趋势/均值；Demo 的 24h/7d 图不进入正式 UI（S14 N/A）。
2. 无独立任务日志 API；只展示 result/attempts（S10 PARTIAL）。
3. 无调度新建/删除、MFA/其他认证策略契约；不展示假入口。
4. 数据页详情沿用现有 Drawer Inspector；不把 Demo 的示例设备/日志/版本写入界面。
5. 真实账号与多设备/多服务联调依赖可用 dev 数据；E2E 使用真实接口形状 fixture。

## 6. 26 项验收对应

| 项 | 证据 |
|---|---|
| S01/S02 | 本矩阵 |
| S03 | `/app/platform` 统一入口、默认运行状态、权限分类、独立 RBAC |
| S04-S07 | 配置读取/差异/确认/版本冲突/未保存保护 |
| S08/S09 | 审计筛选/详情/导出/只读/脱敏 |
| S10/S11 | 任务列表/详情/尝试/取消/重试 |
| S12 | 调度列表/version/next_run/启停 |
| S13/S14 | 健康/依赖/服务/无趋势说明 |
| S15 | 版本/公开默认信息 |
| S16 | 路由/接口权限检查 |
| S17 | 配置/任务/调度审计沿用后端 |
| S18 | 加载/空/异常/局部失败/403 |
| S19/S20 | Deep Black、深/浅主题、精简文案 |
| S21/S22 | 四宽度、键盘、焦点、axe、减动效 |
| S23 | 查询取消、卸载清理、请求/性能 |
| S24 | 登录/首页/RBAC/个人设置回归 |
| S25/S26 | 资产登记、截图/报告/人工验收 |
