# CHANGELOG

- P06-FE-03 扩展前端资产为可操作展厅，增加组件图库、布局与场景、图表、交互和深链接。[验收记录](docs/progress/p06-fe-03/playground.md)

## [Unreleased]

- 2026-12-10：AI Hub Page 02 AI Builder Studio V3 实施：My Workspaces、Build/Edit/Debug 共享工作空间、真实消息/SSE/取消、Agent 草稿保存与版本冲突保护、Debug Console、Release Plan/Quality 展示；Page 01 构建入口与最近构建接入 Studio。真实 UI 创建/保存/取消/重命名/归档/项目切换通过；真实 AI 构建/草稿调试/计划生成/发布因无模型与 Worker 未消费 BLOCKED。单元 116、Chromium 93、Builder 跨浏览器 36、视觉 43、真实 API E2E 通过；未提交。 [报告](docs/progress/ai-hub-page-02.md)

- 2026-12-09：AI Hub Page 01 Workspace V3 实施：AI Hub 专属分组导航、AI First 主舞台、真实项目/最近构建/使用/编辑、独立区块错误与 403、项目切换隔离、深浅色/响应式/键盘与 axe；能力发现/执行/Builder 因后端 Capability 列表契约和 Page 02–04 未交付标记 BLOCKED。单元 113、Chromium 81/4 skip、AI Hub 三浏览器 27、视觉 43、真实 API E2E 通过；38 张导航相关视觉基线更新；未提交。 [报告](docs/progress/ai-hub-page-01.md)

## [v0.1.0] - 2026-12-09

- 首个 VERIX 基础平台源码基线。包含认证与会话、用户与权限、工作台、个人与平台设置、审计和异步任务。整合入口性能优化与文档清理。 [验收与未完成项](docs/progress/verix-optimization.md)

- 2026-12-09 · VERIX-OPT-01 优化登录与首页的冷启动，复用日期格式化器，并行检查任务服务依赖，合并重复文档及验收入口。 [实施与验证](docs/progress/verix-optimization.md)
- 2026-12-08：PHASE-07.0.2 配置契约治理；PlatformConfigProvider、主题/密度/平台名消费、权限门禁、FocusTrap/菜单/快捷键/离线提示、task submit；未提交。
- 2026-12-08：PHASE-07.0.1-R 基线固化审查；工作树/敏感/视觉差异/删除验证完成；Linux 视觉 BLOCKED；未提交/未 push。
- 2026-12-08：PHASE-07.0.1 工程基线治理；工作树分类/提交计划、测试基线、技术文档纠正完成；Linux 视觉 BLOCKED。未提交、未改业务代码。
- 2026-12-08：PHASE-07.0 只读 Platform Foundation Audit，输出六份盘点报告；未改业务代码、未新增依赖。
- 2026-12-08：ORBIT-SYSTEM-01 统一系统设置为 System Console：单入口/默认运行状态、七类真实平台能力、监控 Bento、配置差异与 409 保护、审计/任务/调度 Inspector、CtrlK；侧栏入口更名系统设置。24 PASS / 1 N/A（无历史指标）/ 1 NOT RUN（人工验收）。[报告](docs/progress/orbit-system-01.md)
- 2026-12-08：ORBIT-DEEPBLCK-01 全局深色主题切换为 Deep Black Surface 0–4（#10110F/#151613/#1D1F1B/#262823/#30332C）、侧栏 #35271F、边框/文字重校；功能色和浅色主题不变，33 张深色页面前后截图、43 张视觉与 112 组对比度通过。[报告](docs/progress/orbit-deepblack-01.md)
- 2026-12-08：ORBIT-PERSONAL-01 将个人设置重建为 Personal Studio：单 h1/局部导航/身份卡/sticky 未保存栏、真实资料与 15–1024 密码、深/浅/跟随系统主题预览、会话/登录记录、只读模块权限；ThemeProvider 增加 system/preview，CommandPalette 支持隐藏英文 kicker，页面级离开保护与 CtrlS/CtrlK。更新个人设置视觉基线并复验 43 张全量视觉。[报告](docs/progress/orbit-personal-01.md)
- 2026-12-08：ORBIT-ACCESS-01 将用户/角色/权限统一为 `AccessWorkspacePage`：真实三摘要、统一分段、列表+右侧 Inspector、关联自动定位、按用户恢复查询/分页/选中/滚动，保留全部用户/角色/权限写操作与后端保护；DataTable 增加行选择，权限模块侧栏改为工具栏筛选。23 PASS / 1 N/A（按用户有效权限无后端聚合），更新 15 张访问视觉基线并复验 43 张全量视觉。[实施与验收](docs/progress/orbit-access-01.md)
- 2026-12-08：ORBIT-HOME-01 重建首页为 ORBIT Bento Workspace：深色任务活动焦点区（真实任务 7/14 天趋势与完成子集）、全局侧栏对齐 216/68 深焦糖底与青柠选中态、精简首页说明文字、健康摘要、审计/任务动态、授权快捷入口、命令面板、按账号最近访问与 profile 去重；平台全事件趋势因无聚合 API 不实现。新增 CommandPalette 与导航叶子能力，更新 9 张首页基线并因侧栏变更复验 43 张全量视觉基线。[实施与验收](docs/progress/orbit-home-01.md)
- 2026-12-08：ORBIT-LOGIN-01 重建登录页为 ORBIT Experience System 3.0：58/42 编辑式双区、验证轨道四阶段、真实认证状态与错误映射、Caps Lock/帮助/减少动效/320px 响应式；新增认证语义 Token 与 BrandMark，更新 4 张登录视觉基线。L08 经维护者本次选择跳过，待后续补验。[实施报告](docs/progress/orbit-login-01.md)
- 2026-12-07：Phase 05–06 新增个人设置与平台设置中心、settings capability matrix；真实接入资料/密码/会话、系统配置/安全阈值/审计/任务/调度/健康/版本，补充能力边界与验收。[能力矩阵](docs/progress/settings-capability-matrix.md)
- 2026-12-07：Phase 02.1 Visual Enhancement：Color System V2.2、五级 Surface、语义统计卡与权限目录冷暖对比；补充前后视觉对比与回归。[实施报告](docs/progress/fe2-02.1.md)
- 2026-12-07：FE2-06 新增角色管理、权限管理与用户角色联动；角色状态/权限授权/关联用户、权限目录反查、停用角色撤权、`permission:read` 迁移、审计与真实接口闭环。[实施报告](docs/progress/fe2-06.md)
- 2026-12-07：FE2-05.1.2 精修 Management UI：ModuleLayout 标题去重、用户账号业务区、Feature/Standard 指标、搜索防抖、头像/角色标签/表格/工具栏、焦点边框范围修正。[实施报告](docs/progress/fe2-05.1.2.md)
- 2026-12-07：FE2-05.1.1 重构全局导航为 Global/Module/Page 三层与 Navigation Registry，新增 ModuleTabs/ModuleLayout、ManagementPage、DataToolbar、SegmentedFilter、RoleBadgeList；精修用户管理表格、搜索/筛选、角色、分页与刷新。[实施报告](docs/progress/fe2-05.1.1.md)
- 2026-12-07：FE2-05.1 新增系统设置/用户管理：真实用户列表与筛选分页、详情、新建/编辑、一次性凭据重置、角色分配、启停、权限状态和 `/recover` 激活页；新增 DataTable/Drawer/ConfirmDialog 等组件。[实施报告](docs/progress/fe2-05.1.md)
- 2026-12-07：FE2-04 固化 Design System V2.3 与 Frontend 2.0 架构/组件/页面路线/AI 约束，确认 15 张视觉回归基线；不重新设计登录页或首页。[实施报告](docs/progress/fe2-04.md)
- 2026-12-07：FE2-03.3 建立 Modular UI / Bento Grid 与五种 Surface 容器，恢复空间层次与弱边框，首页拆分三个指标模块、Feature 项目容器、工作动态时间线，并从正式导航移除开发工具。[实施报告](docs/progress/fe2-03.3.md)
- 2026-12-07：FE2-03.2 完成 Visual Refinement，降低工作区棕度、移除厚边框与卡片嵌套，采用开放式欢迎区、横向品牌指标、轻量时间线和紧凑空状态；新增 Timeline 组件并更新 1440/1920 对比证据。[实施报告](docs/progress/fe2-03.2.md)
- 2026-12-07：FE2-03.1 完成 Modern Workspace 视觉升级，重塑内嵌式 App Shell、Surface 层级、导航选中态与首页信息结构；新增 Metric、Surface、WorkspaceHero 与紧凑空状态，更新 1440/1920/响应式/空状态证据。[实施报告](docs/progress/fe2-03.1.md)
- 2026-12-07：FE2-03 建立全局 App Shell 与个人质量工程工作台首页，加入权限导航、折叠侧栏、真实项目/任务数据、空/无权限/异常状态、响应式与视觉基线；登录页保持不变。[实施报告](docs/progress/fe2-03.md)
- 2026-12-07：FE2-02.5.1 优化登录页品牌区为 Editorial 极简风，移除几何背景，桌面 42/58，品牌标题两行并使用青柠强调；登录表单与认证逻辑不变。[实施报告](docs/progress/fe2-02.5.1.md)
- 2026-12-07：FE2-02.5 重构 Color System V2.1（暖沙陶灰/焦糖浓棕/电光青柠），建立独立状态语义色与品牌区高对比文字 Token；新增对比度/旧色扫描门禁，更新组件、登录页、Playground 与视觉基线。[实施报告](docs/progress/fe2-02.5.md)
- 2026-12-07：FE2-02 实现真实登录页、独立 Auth Layout、会话恢复/过期/退出、内部重定向防护、响应式双主题和 52px 控件变体；完成真实认证联调与视觉证据。[实施报告](docs/progress/fe2-02.md)
- 2026-12-07：FE2-01 建立 VERIX Design System 1.0 与前端工程基座，加入深/浅主题、17 个公共组件、API/认证/守卫、Error Boundary、开发专用 Playground、组件登记、Vitest/Playwright/axe/视觉门禁；未开发登录页与首页。[实施报告](docs/progress/fe2-01.md)
- 2026-12-07：FE2-00 归档并删除 Frontend 1.0 全部页面、路由、布局、组件、样式、Storybook、E2E 与视觉基线，保留后端与 API 契约，仅留最小占位入口；迁移、后端回归、镜像构建与隔离集成门禁通过。[清理报告](docs/progress/fe2-00.md)
- 2026-12-04：P06-FE-05 全局侧栏改为单一纵向导航，平台管理与开发工具按域折叠，平台子入口按分组回到侧栏并取消页内左侧目录。[实施记录](docs/progress/p06-fe-05.md)
- 2026-12-04：按 ORBIT Home Demo 调整全局侧栏的宽度、分隔线、选中样式与平台管理位置。
- 2026-12-04：整合登录后全局导航为单一侧栏与顶部工具栏，平台管理子入口并入侧栏。
- 2026-12-04：统一 Global App Shell 与 ORBIT Home，接入真实项目和按账号记录的最近访问，监控、执行记录、调度与审计归入系统设置。
- 2026-12-04：按 HTML 演示重做平台管理双栏和轨道横幅，合并全局入口，正式用户页接入指标、表格和卡片切换及详情抽屉。
- 2026-12-04：登记 ORBIT 平台管理统一页面母版、四模块预览及共享指标、筛选、状态和详情抽屉，资产预览已登记。
- 2026-12-04：移除运维路径的 operations 层，统一模块内目录和内容的左右布局。
- 2026-12-04：系统运维、审计、系统设置及个人页面按 `/platform/` 与 `/account/` 统一路径，移除重复面包屑。
- 2026-12-04：身份与权限使用统一的 `/identity/` 路径，移除该模块面包屑并兼容旧书签。
- 2026-12-04：平台管理收敛为四个入口，前端资产移至开发工具，健康与版本信息归并至系统监控。
- 2026-12-04：确立 ORBIT V3 Chromatic 为 VERIX 默认设计体系，将使用规则写入工程入口、设计规范与前端标准。
- 2026-12-04：身份与权限采用 ORBIT 管理布局，增加用户详情侧板、角色详情与成员跳转，并为权限矩阵加入搜索和角色筛选。
- 2026-12-04：对齐项目列表与概览，组件库提供基础示例入口，登录与账号恢复复用统一认证布局。
- 2026-12-04：对齐系统设置、个人中心和界面偏好的表单布局，个人中心通过独立入口打开界面偏好。
- 2026-12-04：对齐系统运维与审计页面的标题和工具区，明确系统维护与任务记录的视图标题。
- 2026-12-04：统一工作台与界面偏好命名，收敛健康和组件入口，对齐身份与权限页面标题和操作区。
- 2026-12-04：ORBIT 左侧完整导航默认隐藏，顶部保留常用页面切换，底部 Dock 提供命令面板与 Copilot。
- 2026-12-03：前端资产门户采用 ORBIT Design Studio 外观，更新组件实验室与后续页面复用规则。
- 2026-12-03：按 ORBIT 原稿还原悬浮应用框架、点阵轨道、7:5 工作台网格及三种卡片材质，补充深浅主题对照。
- 2026-12-03：P06-FE-04 首批应用框架与工作台接入 ORBIT V3，新增顶部胶囊导航、悬浮命令栏和服务拓扑。[改造记录](docs/progress/p06-fe-04/first-wave.md)
- 2026-12-03：下线 P06-FE-04 独立 ORBIT 样板，清理预览路由和专用资产登记。
- 2026-12-03：P06-FE-04 新增 ORBIT V3 Chromatic 独立可操作样板、双主题、场景色谱、真实组件和业务页面预览；等待视觉方向确认后迁移生产页面。见 [样板记录](docs/progress/p06-fe-04/preview.md)。
- 2026-12-03：P06-FE-03 深浅主题视觉候选获人工确认，前端资产组件与布局截图纳入正式视觉门禁，作为 P06-FE-04 基线。
- 2026-12-03：P06-FE-03 补齐共享组件演示、六种布局、生产动效、Mock 任务反馈和规范正文，并补充三浏览器宽度与真实账号验收证据。见 [最终验收记录](docs/progress/p06-fe-03/summary.md)。
- 2026-12-03：前端资产门户接入 8080 开发环境，新增独立查看权限、页面宽度策略、Storybook 示例与资产清单校验。见 [交付与验收记录](docs/progress/p06-fe-02/summary.md)。
- 2026-12-02：完成 P06-FE-01 前端架构与资产静态盘点，交付机器清单、设计与一致性审计、开源工具研究及前端资产 V0.1 草案；记录 P06-01 历史编号冲突。见 [交付摘要](docs/progress/p06-fe-01/summary.md)。
- 2026-11-30：整理已确认技术方向、架构、设计系统、工程治理及分阶段实施/验收基线。
- 2026-11-30：完成 P04-01 根工程初始化，锁定 Python、uv、Node.js LTS 和 pnpm，新增根工程锁文件、Make 入口、本地配置模板和验证记录。
- 2026-11-30：统一 VERIX 品牌与 `verix-platform` 工程命名，按 Blueprint 归档规范，接入 Codex、Claude Code 和 Cursor 规则入口，加入 ADR 与批次交接模板。见 [P04-02 验证记录](docs/progress/p04-02.md)。
- 2026-11-30：实现 P04-03 三项 Docker 基础服务和启停、健康、日志命令。ARM64 运行验收通过，Linux amd64 原生验收待补。见 [P04-03 验证记录](docs/progress/p04-03.md)。
- 2026-11-30：完成 P04-04 FastAPI 后端脚手架、AsyncSession 和 Alembic、三项依赖探针、OpenAPI 导出与后端质量检查。用户接受 P04-03 ARM64 结果，原生 Linux amd64 验证归入 P04-07 和 P04-08。见 [P04-04 验证记录](docs/progress/p04-04.md)。
- 2026-11-30：完成 P04-05 前端脚手架，加入双主题工作台、命令面板、可调整分栏、组件反馈、Storybook 和 Playwright 检查。真实双主题截图待人工验收。见 [P04-05 验证记录](docs/progress/p04-05.md)。
- 2026-11-30：完成 P04-05-R1 工作台响应式布局、信息密度和中英文切换。六组桌面视口通过自动化检查，截图供人工复验。见 [P04-05-R1 验证记录](docs/progress/p04-05-r1.md)。
- 2026-11-30：完成 P04-06 同源 API、工作台健康状态、SSE 心跳与重连、契约漂移检查和 Vite/Nginx 集成启动。见 [P04-06 验证记录](docs/progress/p04-06.md)。
- 2026-11-30：实施 P04-07 本地质量门禁、提交钩子、三浏览器配置、安全扫描、视觉候选和 GitHub Actions。全量验收待通过。见 [P04-07 验证记录](docs/progress/p04-07.md)。
- 2026-11-30：实施 P04-07-R1 定向安全修复和 Firefox macOS 启动隔离。前端依赖审计和网关镜像扫描通过，后端剩余漏洞及视觉基线待处理。见 [整改记录](docs/progress/p04-07-r1.md)。
- 2026-11-30：完成 P04-07-R3 本机开发风险台账及四张 macOS 视觉基线，确认视觉一致、差异和缺失行为。 [收口记录](docs/progress/p04-07-r3.md)
- 2026-11-30：完成 P04-08 本地脚手架验收，建立 GitHub 接入及生产发布验收清单。 [验收记录](docs/progress/p04-08.md)
- 2026-11-30 · 实施 P05-01 用户体系与登录认证，增加认证迁移、初始管理员命令、会话轮换和撤销、中英文双主题登录及受保护工作台。 [验证记录](docs/progress/p05-01.md)
- 2026-12-01 · 实施 P05-02 RBAC、内置角色、角色权限矩阵和多角色分配，并更新获批的 P05-01 视觉基线。 [验证记录](docs/progress/p05-02.md)
- 2026-12-01 · 实施 P05-03 用户管理与个人中心，加入一次性密码重置凭据、登录记录及活动会话管理。 [验证记录](docs/progress/p05-03.md)
- 2026-12-01 · 实施 P05-04 系统设置中心、版本化动态配置、变更记录和登录限流策略热更新。 [验证记录](docs/progress/p05-04.md)
- 2026-12-01 · P055-02 明确事务所有权，增加类型化事件和跨模块边界校验。 [实施报告](docs/progress/p055-02.md)
- 2026-12-01 · P055-01 新增后端模块显式注册、公开契约和架构门禁。 [验证记录](docs/progress/p055-01.md)
- 2026-12-01 · P05-07 增加 Foundation 常驻栈、运维和备份恢复命令，修复 glob 开发依赖中危公告。 [验收清单](docs/progress/p05-07.md)
- 2026-12-01 · 实施 P05-ID 技术主键与业务编号双轨、增量迁移及编号搜索复制。 [验证记录](docs/progress/p05-id.md)
- 2026-12-01 · 实施 P05-06 Celery Worker、Beat 调度、异步维护任务及实时任务中心。 [验证记录](docs/progress/p05-06.md)
- 2026-12-01 · 实施 P05-05 统一操作审计、安全日志、凭据脱敏、权限隔离及审计中心。 [验证记录](docs/progress/p05-05.md)
- 2026-12-01 · 实施 P055-03 前端显式模块注册、依赖图门禁、身份范围内的查询缓存和请求取消。 [实施报告](docs/progress/p055-03.md)
- 2026-12-01 · P055-04 按确认方案重排业务空间、平台管理及固定个人中心，并以片段链接复用权限矩阵和系统健康面板。 [实施报告](docs/progress/p055-04-navigation.md)

- 2026-12-01 · P055-05 建立公共组件目录、页面模式、UI/UX 开发验收清单及可执行治理门禁，收敛既有浮层 Token。 [实施报告](docs/progress/p055-05.md)

- 2026-12-02 · P055-05A 聚合平台侧栏、增加 URL 驱动的管理页内 Tab 并移除全局工作台标签。 [实施报告](docs/progress/p055-05a.md)
- 2026-12-02 · P055-05A 功能与架构报告级、人工视觉验收通过，更新四张 macOS 正式视觉基线并复验通过；核查网关 CVE-2026-124709 的两条 HIGH 包记录并补充待修复台账，严格安全门禁继续阻断。 [实施报告](docs/progress/p055-05a.md) · [风险台账](docs/progress/p04-07-r3.md)
- 2026-12-02 · P055-06 在隔离环境验证临时标签模块扩展能力，保存差异和证据后清理；正式功能、架构及视觉回归通过，严格安全门禁继续阻断，常驻 8080 未替换。 [实施报告](docs/progress/p055-06.md) · [总体架构验收](docs/progress/p055-06-architecture-acceptance.md)
