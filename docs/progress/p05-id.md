# P05-ID · VERIX 全局 ID 体系标准化

执行日期 2026-12-01。迁移 `0008_business_ids` 保留全部已有技术标识和关系，为用户、角色、执行任务回填编号。空库中三个内置角色依固定 UUID 顺序分配编号。历史用户和运行任务按创建时间及 UUID 排序，历史自定义角色按 UUID 排序。新写入由数据库生成 UUID v7 与业务编号，允许内部导入历史 UUID。每类序列独立，唯一约束覆盖完整编号，触发器拒绝显式分配和更改编号。

## 数据库与 API 盘点

表内列出主键索引之外的关系和索引。UUID v4 指 P05-ID 前的应用生成方式。

| 表 | 主键及来源 | 外键与附加索引 | API 用途 |
| --- | --- | --- | --- |
| alembic_version | revision 字符串，Alembic | 主键 | 迁移内部 |
| identity_users | UUID v4，应用 | 用户名唯一，重置过期部分索引 | 认证主体、账号、成员、用户详情 |
| identity_sessions | UUID v4，应用 | 用户 FK 级联，用户与过期索引 | 当前会话、活动会话撤销 |
| identity_refresh_tokens | 摘要字符串 | 会话 FK 级联、索引 | 刷新 Cookie 的服务端校验 |
| identity_roles | 固定内置 UUID 或应用 UUID v4 | 角色名称唯一 | 角色 CRUD、角色筛选与分配 |
| identity_permissions | 注册的权限代码 | 主键 | 权限目录和鉴权 |
| identity_role_permissions | 角色 UUID 与权限代码组合键 | 两项 FK，角色级联，权限索引 | 角色权限矩阵 |
| identity_user_roles | 用户 UUID 与角色 UUID 组合键 | 两项 FK，用户级联，角色索引 | 成员、用户角色及授权 |
| identity_login_records | UUID v4，应用 | 用户 FK 级联，用户与时间组合索引 | 登录历史使用时间和结果 |
| system_configuration | 固定整数 1 | 单例与版本约束 | 配置读取和更新 |
| system_configuration_changes | 整数配置版本 | 主键，操作者 UUID 和请求 ID 为追溯值 | 配置变更历史内部记录 |
| audit_events | UUID v4，应用 | 操作者、动作、模块、分类、结果、请求 ID、时间与 ID 索引 | 审计详情、筛选、导出 |
| task_schedules | 注册任务类型字符串 | 主键 | 定时计划读写与历史筛选 |
| task_runs | UUID v4，ORM | 调度类型 FK，投递、调度历史、租约、创建、更新时间、操作者与幂等键唯一约束 | 执行列表、详情、取消、重试、Broker 载荷 |
| task_attempts | 任务 UUID 与尝试整数序号 | 任务 FK | 执行历史 |

请求关联 ID、JWT jti 与提交幂等键使用随机 UUID。刷新令牌的凭据与摘要各自沿用认证实现。

## 界面与兼容

用户列表和任务执行列表优先展示服务端编号，角色目录显示名称、编号和折叠的技术 ID。用户可沿用姓名搜索，也可输入完整 USR 编号。角色目录按名称或 ROL 编号片段筛选。任务列表可结合状态、调度和完整 RUN 编号筛选。编号支持复制，技术详情可展开完整 UUID。审计列表的操作者列和筛选沿用完整 UUID，详情保留操作者、资源和请求标识。会话页面以时间及状态展示，撤销请求与前端列表仍使用内部 UUID。角色分配表单显示名称并提交完整 UUID，调度以注册的任务类型为键。用户名继续用于登录和个人中心。

API 保留资源 UUID、关系字段、路径与授权策略，管理记录新增 `business_number`。业务编号从数据库读取，前端复制显示值。回滚消耗的编号保留为空号，迁移采用前向修复策略。生产回填锁时长待真实数据量评估。

[设计 ADR](../adr/0004-global-id.md) · [ID 规范](../standards/12-ID-STANDARD.md)

## 验证结果

- 本地 macOS ARM64 与 Docker Compose。PostgreSQL 空库升级至 `0008_business_ids`，Alembic 无漂移，OpenAPI 类型校验通过。历史库探针从 `0007_tasks` 回填，核对已有用户 UUID 及角色关联，验证 24 路并发角色编号、回滚不回收与数据库重启后续号。 [迁移探针日志](../../artifacts/p05-id/migration.log)
- 静态检查、构建、后端 16 项和前端 17 项测试通过。Chromium、Firefox、WebKit 共 84 项通过，包括编号搜索和历史认证、RBAC、账号、审计及任务流程。历史视觉基线 4 项通过。真实任务集成另外覆盖重复提交、重复投递和依赖恢复。首轮任务用例遇到行定位和弹层焦点断言时序问题，修正测试后全量通过。 [综合门禁日志](../../artifacts/p05-id/ci-acceptance.log)
- 本地使用仓库 Playwright 执行浏览器验证，当前环境无 Browser 插件。 [浅色中文任务列表](../../artifacts/p05-id/tasks-light-zh-CN.png) · [深色英文任务详情](../../artifacts/p05-id/task-detail-dark-en-US.png)
- `make ci` 因严格安全扫描退出。后端镜像 13 个 HIGH CVE、53 条包记录与 P05-06 完全相同。pnpm 仍报告既有 `glob` 开发依赖中危公告 GHSA-qxr8-q827-836c。网关镜像扫描零发现。 [后端扫描](../../artifacts/security/trivy-verix-qa-46a098872ef1-backend.json) · [前端扫描](../../artifacts/security/pnpm-audit.json)

## 验收操作

在开发环境运行 `make migrate`。打开用户、角色、任务页面，分别输入 USR、ROL、RUN 编号验证筛选和复制，再在详情展开完整 UUID。迁移后的序列与已发编号需纳入备份恢复演练。生产数据规模下的回填锁时长仍待验证。

P05-07 复核了真实运行截图与编号搜索回归。维护者视觉签收见最终验收清单。 [P05-07](p05-07.md)
