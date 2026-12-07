# 10 · 分批实施计划

每个批次独立验收并保存证据。实际进度以 [TASKS](../../TASKS.md) 和 [PROJECT_STATUS](../../PROJECT_STATUS.md) 为准。明确阻塞时可在现有授权内完成独立工作。按脚手架、基础服务和首个业务模块的顺序推进。

| ID | 工作内容 | 产物/验收 |
|---|---|---|
| P04-01 | Monorepo、工具版本验证、根配置、.gitignore、.env.example、Make 入口 | Git 状态清晰，依赖版本与许可决策可追溯，目录规范一致 |
| P04-02 | AI 规范归档、工具规则适配、ADR、状态文件、最小模板 | AI 从仓库读取规范，文档引用有效，保留单一规范源 |
| P04-03 | Compose PostgreSQL、Redis、RabbitMQ | 健康检查、持久卷、私网、开发凭据、重启保留数据 |
| P04-04 | FastAPI、SQLAlchemy、Alembic、配置、日志、错误、探针 | 空库迁移，服务可启动，探针真实，最小 API 测试通过 |
| P04-05 | React、Vite、shadcn、Tailwind、路由、主题、基础组件 | 双主题、基本工作台、Storybook、类型检查 |
| P04-06 | Axios、Query、OpenAPI 生成、前端健康状态 | 浏览器调用真实 API，契约生成无漂移，错误态可用 |
| P04-07 | CI 配置、本地 hooks、静态、架构、安全、自动化与视觉检查 | 本地结果及开发风险台账可追溯，命令保留严格扫描失败状态 |
| P04-08 | 本地脚手架最终验收 | 新的隔离工程从初始化到启动、测试的可复现记录，GitHub 接入及生产待验清单 |
| P05-01 | 用户体系与登录认证，覆盖后端身份模块和前端登录入口 | 登录、退出、刷新、恢复、拒绝与重放测试，双主题截图 |
| P05-02 | 角色权限与 RBAC | 多角色、角色权限矩阵、即时撤销、越权防护和视觉回归 |
| P05-03 | 用户管理与个人中心 | 分页查询、角色分配、密码重置、活动会话管理与视觉回归 |
| P05-04 | 系统设置与配置管理 | 配置版本、权限、动态策略、重启恢复和浏览器验收 |
| P05-05 | 操作审计与安全日志 | 事务一致性、追加保护、检索与导出、视觉回归 |
| P05-06 | Celery 异步任务、定时调度、维护任务和任务中心 | 投递一致性、故障恢复、数据保留、SSE、权限及视觉回归 |
| P06-01 | 首个业务模块需求设计 | 默认建议项目管理；确认范围、权限、验收后才编码 |
| FE2-00 | Frontend 2.0 Phase 00 旧前端清理 | 旧 UI 清零、归档/回滚点、后端回归、最小入口可构建 |
| FE2-01 | Frontend 2.0 Phase 01 设计系统与工程基座 | Token/双主题、基础组件、最小应用、API/认证/守卫、Playground、工程检查 |
| FE2-02 | Frontend 2.0 Phase 02 登录页 | 独立 Auth Layout、真实认证、会话/重定向/错误状态、响应式与视觉验收 |
| FE2-02.5 | Frontend 2.0 Color System V2.1 | 全局色彩迁移、组件/登录页换色、独立状态色、对比度与旧色扫描、前后对比截图 |
| FE2-02.1 | Visual Enhancement | Color System V2.2、五级 Surface、语义 MetricCard、权限目录冷暖对比、前后截图与回归 |
| FE2-05S | 个人设置 | 资料、密码、会话、登录记录、主题、有效权限；用户菜单入口 |
| FE2-06S | 系统设置 | 参数、认证策略、审计、平台任务、调度、健康、版本；能力矩阵驱动 |
| FE2-02.5.1 | Frontend 2.0 登录页 Editorial 品牌区 | 移除几何背景、42/58 布局、两行品牌标题、底部标语、视觉与登录回归 |
| FE2-03 | Frontend 2.0 全局应用框架与首页 | App Shell、权限导航、个人工作台、真实项目/任务、响应式与验收证据 |
| FE2-03.1 | Frontend 2.0 Modern Workspace 视觉升级 | 内嵌 App Shell、Surface 层级、导航选中态、首页重组、1440/1920/空状态/响应式 |
| FE2-03.2 | Frontend 2.0 Visual Refinement | 降低棕度、无外框 Surface、开放式欢迎区、横向指标、时间线、紧凑空状态、对比与回归 |
| FE2-03.3 | Frontend 2.0 Modular UI & Spatial Hierarchy | 五种 Surface、Bento 栅格、三指标模块、Feature 项目、工作动态、正式导航清理 |
| FE2-04 | Design System V2.3 基线固化 | 设计系统、App Shell、组件、页面路线、AI 约束、15 张视觉基线 |
| FE2-05.1 | 系统设置 / 用户管理 | 真实用户列表、创建/编辑/详情、一次性凭据、角色、启停、权限与恢复页 |
| FE2-05.1.1 | Global Navigation & Management UI Refinement | 三层导航、Navigation Registry、ModuleTabs、ManagementPage、DataToolbar、RoleBadgeList、视觉回归 |
| FE2-05.1.2 | Management UI Polish | ModuleLayout 标题、用户账号、Feature 指标、搜索防抖、头像/角色/表格/工具栏、焦点修正 |
| FE2-06 | 角色管理 / 权限管理 / 用户角色联动 | 角色 CRUD/状态/授权、权限目录、用户多角色、停用撤权、审计与真实接口 |

## 统一命令

`make help` 和 `make init` 在 P04-01 实现。P04-03 提供基础设施的 `make dev`、`make stop`、`make logs` 和 `make doctor`。P04-04 提供后端构建、迁移、质量检查及契约导出，见 [P04-04 验证记录](p04-04.md)。P04-06 提供 `make app-dev` / `make app-stop`、`make gateway-start` / `make gateway-stop` 和 `make api-generate` / `make api-check`。P04-07 通过 `make ci` 运行综合门禁，`make verify` 为同一入口。

| 命令 | 行为 |
|---|---|
| make init | 校验工具、安装锁定依赖、准备本地配置，不覆盖已有 .env |
| make dev | 后台启动基础设施并等待健康，后端单独通过 `make backend-dev` 启动 |
| make stop | 停止开发服务，不删除数据卷 |
| make check | 静态、类型与格式检查 |
| make format | 格式化受控源码 |
| make test | 执行测试，失败返回非零 |
| make migrate | 当前升级开发 PostgreSQL 到 Alembic head，生产需审批 |
| make build | 构建前端最小入口、后端镜像与网关镜像 |
| make doctor | 检查依赖、配置和服务健康，不泄露密钥 |
| make logs | 查看最近的基础设施日志，遮蔽当前配置的密码 |
| make ci / make verify | 执行隔离集成与安全门禁；浏览器/视觉门禁在对应页面重建后恢复 |

GitHub/GitHub Actions、Make 为暂定基线；Windows 如无 Make，优先验证 WSL2 或提供等价脚本（不维护两套业务逻辑）。不未经确认安装全局工具或改变主机环境。开发启动方式、端口等在实际环境验证后记录。

## 退出条件
按[验收标准](11-ACCEPTANCE-CRITERIA.md)完成 P04 和 P05 的必需项，获授权后方可进入 P06。模拟数据、占位页面和未运行检查须显式标明。
