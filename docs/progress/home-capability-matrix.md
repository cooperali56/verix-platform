# 首页能力映射（ORBIT-HOME-01）

日期：2026-12-08
页面：Page 02 / Home Workspace
范围：仅首页及必要公共基础能力；不新增后端，不改用户管理页面，不进入项目/测试业务。

状态枚举：READY / EXISTING / PARTIAL / BLOCKED / EXCLUDED / UNKNOWN。本表以当前仓库代码与 OpenAPI 为准，不采用原型示例数据。

## 1. Page Brief

| 字段 | 内容 |
|---|---|
| Page ID / 名称 | ORBIT-HOME-01 / Home Workspace |
| 类型 | Bento Workspace |
| 用户与主任务 | 登录用户：快速确认自己可见的项目/任务、平台运行状态，进入已有管理功能；管理员额外查看运行依赖与真实审计动态 |
| 现状证据 | 当前首页为 Phase 03.3 Bento：欢迎区、项目 Feature、处理中/工作记录指标、我的工作、最近访问、工作动态；数据来自 `/projects`、`/tasks`、本地最近访问 |
| 功能边界 | 真实接口：`/identity/profile`、`/projects`、`/tasks`、`/system/health`、`/audit/events`；权限：`project:read`、`task:read`、`system:read`、`audit:read`；不新增统计聚合、通知或全局搜索后端 |
| 设计目标 | 非等宽 Bento 主次层级；真实数据而非趋势伪造；局部失败隔离；命令面板与最近访问提高键盘效率；按账号隔离本地偏好；状态完整 |
| 不在范围 | 后端聚合/趋势 API、项目详情、测试业务、AI 能力中心、用户管理页面改造、通知中心、全局搜索服务 |
| 约束 | 复用 App Shell、路由、权限、API 客户端、Token、组件；默认深色；390/768/1024/1440+；WCAG AA；减少动效；不展示未授权数据 |
| 验收目标 | 能力映射完整；所有入口真实可达；命令面板/最近访问/筛选/重试可用；加载/空/失败/无权限隔离；24 项验收有证据 |

## 2. 能力映射

| 功能 | API / 服务 | 权限 | 数据来源 / 时间语义 | 前端入口 | 状态 | 验收证据 |
|---|---|---|---|---|---|---|
| 当前会话身份 | 认证会话 `AuthState.user` | 已登录 | 登录响应，会话级 | App Shell / 首页标题 | EXISTING | `auth-provider` 单测、E2E 登录 |
| 显示名称 | `GET /identity/profile` | 已登录 | 当前账号资料；失败回退 username | 首页标题 | EXISTING | 首页单测 / E2E fixture |
| 可见项目 | `GET /projects` | `project:read` | 当前账号可见项目列表；无分页参数 | 工作概览 / 可见项目 | EXISTING | 首页单测、E2E |
| 处理中任务 | `GET /tasks?limit=100` | `task:read` | 最近 100 条任务，前端按 `actor_id` 过滤当前账号、`queued/running/cancel_requested` | 工作概览 / 我的任务 | PARTIAL | 首页单测、E2E；仅最近 100 条 |
| 可访问入口 | `navigationRegistry` + `buildNavigationLeaves` | 按页面权限过滤 | 前端导航注册表，静态声明 + 当前会话权限 | 快捷访问 / 命令面板 / 最近访问过滤 | READY | 导航单测、E2E |
| 任务活动趋势 | `GET /tasks?limit=100` | `task:read` | 当前账号可见任务按 `updated_at` 归入本地日期；近 7/14 天；仅最近 100 条，任务最后更新计一次 | 工作概览首屏 | PARTIAL | 首页 E2E：7/14 切换、键盘点、数据表；口径文案 |
| 平台全事件趋势 | 无授权聚合 API | — | 审计接口无时间桶/聚合；不抓取全量日志，也不以客户端多次计数代替 | — | EXCLUDED | 本表 + OpenAPI；不在首屏声称平台活动总量 |
| 运行状态摘要 | `GET /system/health` | 已登录 API；页面按 `system:read` 显示 | 实时健康检查 `{status, dependencies.postgres/redis/rabbitmq}`；不做 uptime 统计 | 运行状态卡 | EXISTING | 平台健康页、首页单测/E2E |
| 任务服务状态 | `GET /tasks/status` | `task:read` | Worker/Beat/Broker/Redis/队列；已有健康页 | 不在首页重复，链接到运行状态 | EXISTING | 平台健康页 |
| 最近动态（管理员） | `GET /audit/events?limit=4&category=` | `audit:read` | 审计事件，按发生时间倒序；分类 operation/login/security | 最近动态 | EXISTING | 首页单测/E2E、审计页 |
| 最近动态（普通用户） | `GET /tasks?limit=100` | `task:read` | 当前账号任务按 `updated_at` 倒序，作为“我的任务动态” | 最近动态（回退来源） | PARTIAL | 首页单测/E2E；仅最近 100 条 |
| 动态详情 | `GET /audit/events/{id}` | `audit:read` | 审计详情含 before/after、source_ip 等 | 首页不展示详情，仅链接审计页 | EXISTING / 首页未接入 | 避免在首页暴露敏感快照 |
| 最近访问 | 本地偏好（按账号键） | 仅本人 | `localStorage`，仅路径/名称/时间；权限过滤后清理非法项 | 快捷访问下方 | READY（本批改造） | 单测：多账号隔离、非法路径过滤 |
| 命令面板 | 本地索引（导航叶子） | 按权限 | 实时过滤已授权路由；无后端搜索 | 首页标题操作 / Ctrl·⌘K | READY（本批新增） | 组件单测、E2E 键盘 |
| 全局搜索 | 无后端搜索 API | — | 仅本地已授权入口 | 命令面板 | EXCLUDED | OpenAPI 无搜索接口 |
| 通知/未读数 | 无 API | — | — | — | EXCLUDED | 不展示虚构通知 |
| 深浅主题 | `ThemeProvider` | 已登录 | `verix-theme`，首帧恢复 | App Shell 顶栏 | EXISTING | 主题单测/E2E |
| 减少动效 | `prefers-reduced-motion` | 系统 | 全局 base.css；首页无常驻动画 | 全局 | EXISTING | E2E computed style |

## 3. 设计偏差与取舍

| 原型 | 正式实现 | 原因 |
|---|---|---|
| 7/14 天平台活动趋势 + “其中任务”折线 | 7/14 天“任务活动趋势”：任务更新 + 其中已完成，数据来自现有 `/tasks` | 无审计聚合 API；使用真实任务口径替代，明确最近 100 条与最后更新语义，不冒充平台全事件 |
| 4 个服务健康行（含示例名称） | 真实 `postgres/redis/rabbitmq` 3 项 + 总体状态 | 仅使用现有健康检查字段，不虚构服务或 uptime |
| 快捷入口固定 4 个 | 从导航注册表按权限生成，展示优先项，命令面板可查全部 | 不展示未开发/越权入口 |
| 最近动态示例事件 | 审计事件（`audit:read`）或当前账号任务动态（`task:read`） | 只用真实查询；无权限时隐藏或显示合法空态 |
| 演示状态切换器 / 示例数据标记 | 不进入生产；真实请求状态驱动 | 安全与真实性 |
| 顶部独立搜索框 | 首页标题区命令按钮 + Ctrl/⌘K，复用全局 App Shell | 不改变全局导航结构，保持本期范围 |
| 常驻减少动效开关 | 复用系统 `prefers-reduced-motion` | 仓库无全局动效偏好；不另建冲突系统 |
| 最近访问跨账号 | 按账号 id 隔离并过滤非法路径 | 多账号隐私与权限变化 |

## 4. 安全与隐私

- 所有查询继续经 `apiClient` 同源请求与认证头；服务端鉴权不变。
- 首页不展示审计 `before/after`、`source_ip`、`request_id`、令牌或内部错误栈。
- 本地最近访问只存路径、名称与时间，按账号键隔离；读取时拒绝非内部路径，并按当前权限清理。
- 命令面板只索引当前账号可访问的导航叶子，不读取后端搜索。
- 无权限能力不渲染可用入口，不以禁用按钮伪装已支持。

## 5. 后续补验

- 真实账号的首页成功路径（登录后首屏、权限差异）依赖可用 dev 账号；当前 dev `identity_users` 为空。
- 图表验收 H09/H10 为 N/A（无聚合 API）；若后续新增授权聚合接口，再单独设计趋势。