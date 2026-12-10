# PROJECT_STATUS

更新日期 2026-12-09。Phase 04 本地开发基线验收完成。P05-01 功能及人工视觉验收通过。P05-02 视觉与操作体验已获人工确认。P05-03 人工视觉验收通过。P05-04 人工视觉验收通过。P05-05 人工视觉验收通过。P05-06 人工功能及视觉验收通过。

已完成（仅设计确认）：后端/前端核心技术方向、UI 主题、数据库与中间件、异步任务、工程架构、AI 治理。

已完成：在既有 Git 仓库中建立根工程配置、运行时版本、uv/pnpm 锁文件和统一 Make 入口。macOS arm64 临时环境已验证锁定安装、重复初始化、锁文件失败路径及未实现目标的退出码。核心前后端候选依赖已完成解析和直接依赖许可证核对。详见 [P04-01 验证记录](docs/progress/p04-01.md)。

VERIX 的规范已按 Blueprint 归档，由 [AGENTS](AGENTS.md) 与 [README 规范索引](README.md#规范索引)导航。Claude Code 和 Cursor 使用适配入口。工具加载与未完成的跨会话验收见 [P04-02 验证记录](docs/progress/p04-02.md)。

用户接受 P04-03 ARM64 结果。原生 Linux amd64 基础设施验证转入私有 GitHub 接入阶段。详见 [P04-03 验证记录](docs/progress/p04-03.md)。

P04-04 后端工作区、FastAPI 生命周期、异步连接、Alembic 和质量检查已完成。ARM64 上验证真实启动、三项依赖故障与恢复、事务、迁移、退出释放资源和契约导出。详见 [P04-04 验证记录](docs/progress/p04-04.md)。

P04-05 前端工作区、双主题工作台、组件预览与 Storybook 已完成工程检查。Chromium 验证导航、快捷键、刷新后的偏好恢复及桌面布局，浅色和深色截图供人工验收。[P04-05 验证记录](docs/progress/p04-05.md)

P04-05-R1 优化笔记本的工作区比例，加入中英文和可持久化的信息密度。六组指定视口和相关交互已通过 Chromium 检查。[P04-05-R1 验证记录](docs/progress/p04-05-r1.md)

P04-06 通过 Vite 和 Nginx 同源代理接入真实健康 API、SSE 心跳和双语错误反馈。ARM64 已验证依赖故障、后端启停、重连、资源释放及契约检查。[P04-06 验证记录](docs/progress/p04-06.md)

P04-07 已建立综合质量门禁和 GitHub Actions 配置。静态、单元、构建和 ARM64 基础设施通过。初次验收发现 Firefox 启动失败与安全扫描告警。[P04-07 验证记录](docs/progress/p04-07.md)

P04-07-R1 在本地 ARM64 通过三浏览器 54 项 E2E，前端依赖审计与网关镜像扫描归零。后端剩余 13 个 HIGH CVE，视觉基线和基础镜像方案待批准。远程 CI、原生 Linux amd64 与分支保护待验收。[P04-07-R1 整改记录](docs/progress/p04-07-r1.md)

P04-07-R3 保留 Debian 镜像，后端 13 个 HIGH CVE 按本机开发范围管理，台账到期日为 2026-12-30。macOS 四张基线通过一致、差异及缺失验证。 [R3 收口记录](docs/progress/p04-07-r3.md)

P04-08 从隔离副本初始化并完成真实运行、三浏览器、迁移和契约验证。严格 `make ci` 仍因后端 HIGH 发现返回非零。原生 Linux AMD64、Linux 视觉基线、远程 CI、分支保护以及生产发布待验。 [P04-08 验收与清单](docs/progress/p04-08.md)

P05-01 实现本地账号登录、会话恢复、刷新轮换、重放撤销与退出，完成真实 PostgreSQL 和 Redis 验证。双主题登录截图及工作台视觉差异已通过人工验收。严格安全门禁仍报告既有 13 个后端 HIGH CVE。 [P05-01 验证与截图](docs/progress/p05-01.md)

P05-02 增加 RBAC 数据迁移、权限校验和双语角色管理，逐项核对并更新 P05-01 四张 macOS 视觉基线。 [P05-02 验证记录](docs/progress/p05-02.md)

P05-03 实现用户管理、个人中心、密码重置和活动会话管理。 [P05-03 验证记录](docs/progress/p05-03.md)

P05-04 实现版本化系统配置、登录策略动态生效、配置变更记录和系统设置中心。 [P05-04 验证记录](docs/progress/p05-04.md)

P05-05 实现 PostgreSQL 追加式审计、基础模块事件接入和双语审计中心。真实服务探针、三浏览器 78 项及历史视觉 4 项通过。严格安全门禁仍因既有 13 个后端 HIGH CVE 报告失败。 [P05-05 验证记录](docs/progress/p05-05.md)

P05-06 接入 Celery Worker、Beat、维护任务及双语任务中心。真实故障恢复、三浏览器 84 项及历史视觉 4 项通过。严格门禁报告 13 个既有后端 HIGH CVE 和 1 个前端开发依赖中危公告。 [P05-06 验证记录](docs/progress/p05-06.md)

P05-ID 实施用户、角色和执行任务的 UUID v7 与业务编号，人工验收通过。 [验证记录](docs/progress/p05-id.md)

P05-07 建立 Foundation 常驻运行、升级及备份恢复流程。P05-06 功能复验和 P05-ID 截图审阅已完成。维护者已确认人工功能及视觉验收通过，macOS 实际重启复验延期。 [P05-07 验收清单](docs/progress/p05-07.md)

Phase 05.5 进入 P055-01，后端模块注册和边界门禁已实施，待验收。 [验证记录](docs/progress/p055-01.md)

P055-01 架构报告原则通过。P055-02 功能及架构报告有条件通过。 [验证记录](docs/progress/p055-02.md)

P055-03 完成前端模块注册、依赖门禁与会话隔离，报告级审核有条件通过。严格安全门禁保留既有失败状态。 [实施报告](docs/progress/p055-03.md)

P055-04 平台导航治理按修订后的授权配置业务空间、平台管理及固定个人中心。三浏览器 90 项通过，严格安全门禁保留既有 HIGH CVE，人工视觉验收已通过，四组 macOS 视觉基线更新并复验通过。已授权晋升导航网关至固定 8080 入口，常驻卷与历史数据复核通过，隔离验收环境已退役。架构审核待确认。 [实施报告](docs/progress/p055-04-navigation.md)

P055-05 完成组件目录、Token 治理、页面模式及 UI/UX 开发门禁。三浏览器 90 项与 P055-04 原视觉基线 4 项通过。严格安全门禁保留 13 个既有 HIGH CVE，等待架构审核。 [实施报告](docs/progress/p055-05.md)

P055-05A 完成平台四入口、页内 Tab 和全局标签清理，功能与架构报告级、人工视觉及四张正式基线复验通过；三浏览器 90 项通过。网关新增同一 CVE 的两条 HIGH 包记录，已核查为漏洞库对既有组件的新识别；当前配置无 QUIC 触发路径，仍待修复且严格安全门禁继续阻断。常驻 8080 保持原版本，七个容器健康且入口返回 HTTP 200。 [实施报告](docs/progress/p055-05a.md) · [风险台账](docs/progress/p04-07-r3.md#p055-05a-网关新增扫描发现待修复)

P055-06 在隔离副本实现并移除临时全局标签模块，记录首次门禁问题后通过后端/前端、三浏览器与视觉验证。正式源码 311 个文件哈希与实验前一致，标签权限、路由、迁移和测试数据未进入正式产品。正式 `make ci` 的功能、架构、E2E 90 项、Storybook 3 项及视觉 4 项通过，严格安全门禁仍因既有后端 13 个 HIGH CVE/53 条包记录及网关同一 CVE/2 条包记录返回非零。常驻 8080 未替换，Phase 05.5 总体架构验收待人工审核。 [实施报告](docs/progress/p055-06.md) · [扩展能力评估](docs/progress/p055-06-extension-assessment.md) · [总体架构验收](docs/progress/p055-06-architecture-acceptance.md)

P055-07 已建立 Phase 05.5 本地基线与 dev 开发环境。功能回归通过，严格安全门禁继续阻断，等待人工验收。 [实施报告](docs/progress/p055-07.md)

P055-07A 已将常驻开发入口统一至 8080。历史数据恢复、完整回归及 SSE、Worker、旧版回切专项已记录，待人工最终验收。 [报告](docs/progress/p055-07a.md)

P06-FE-01 盘点已审核，P06-FE-02 功能主体已审核通过。P06-FE-03 完成共享组件、布局、动效与交互补齐，并在三种浏览器验证宽度和真实账号权限；2026-12-03 人工视觉确认并完成本机正式视觉基线复验。 [最终验收记录](docs/progress/p06-fe-03/summary.md)

P06-FE-03 扩展交付组件图库、12 种工作台布局、10 个可操作模板及数据与交互示例，在现有 8080 环境验证。2026-12-03 维护者确认深浅主题视觉候选，正式视觉基线纳入门禁。详见 [实施与验收](docs/progress/p06-fe-03/playground.md)。

P06-FE-04 已将 ORBIT V3 主题、胶囊导航与悬浮命令栏接入应用框架，并将工作台改为 Bento 构图、品牌轨道与真实服务拓扑。[首批改造记录](docs/progress/p06-fe-04/first-wave.md)已按原始 HTML 复刻首批构图并提供深浅主题同屏对照，首批已获人工确认。

P06-FE-04 前端资产门户采用 ORBIT Design Studio 版式，新增页面复用与验证规则见 [页面模式](docs/design/PAGE-PATTERNS.md#orbit-新页面复用规则)。

P06-FE-04 按最新反馈调整应用框架。顶部用于常用页面切换，底部 Dock 承载命令面板与 Copilot，左侧完整导航默认隐藏。待人工验收。

P06-FE-04 已统一工作台和界面偏好命名，组件快捷入口优先进入前端资产组件库，健康详情进入系统监控。身份与权限首批对齐标题和操作区，保留各视图及权限。待人工验收，设置页既有截图基线待复核。

P06-FE-04 第二批完成系统运维与审计的页面整理。系统维护使用独立标题和说明，任务筛选聚合为工具区，监控和审计标题布局与管理页对齐。待人工验收。

P06-FE-04 第三批完成系统设置、个人中心和界面偏好的表单布局整理。个人中心通过页头入口访问独立偏好页，平台默认值继续在系统设置管理。待人工验收，旧视觉快照保留供对照。

P06-FE-04 第四、五批完成项目、前端资产、登录与账号恢复的页面整理。项目列表和概览对齐通用布局，前端资产组件库提供原基础示例入口，登录与恢复复用同一个认证框架。五批整理待人工验收，既有视觉基线保留供对照。

P06-FE-04 顶部快捷导航按业务空间筛选，前端资产继续从完整导航打开。顶部右侧新增个人中心图标，底部 Dock 新增界面偏好图标，待人工验收。

P06-FE-04 身份与权限已接入 ORBIT 用户详情面板、角色目录与详情、独立权限矩阵。查看成员使用现有用户列表的角色筛选 API。具备分配权限且无用户读取权限的账号仍可在角色页分配成员。本次沿用后端接口和权限，无数据库变更。静态检查通过，待人工验收。

ORBIT V3 Chromatic 已成为 VERIX 默认设计体系。工程入口、设计规范与前端标准统一指向现有 Token、应用框架、页面模式与资产登记流程；P06-FE-04 已改页面仍按当前批次记录完成人工验收。

平台管理已收敛为身份与权限、系统运维、审计日志和系统设置四类。前端资产归入开发工具。系统运维默认打开有权访问的系统监控或执行记录，定时调度沿用原查询地址；监控集中展示健康状态与平台、API 版本，系统设置仅保留配置分类。既有接口与权限保持，待人工验收。

身份与权限统一使用 /identity/users、/identity/roles 和 /identity/permissions，页内 Tab 与页面标题表达当前位置。原用户、角色和权限矩阵 URL 自动跳转，权限沿用现有规则，待人工验收。

系统运维、审计日志、系统设置、个人中心与界面偏好已切换至 /platform/ 和 /account/ 路由，移除对应的工作台面包屑。旧地址继续跳转，任务查询参数保留。待人工验收。

系统运维改用 /platform/monitoring 与 /platform/tasks，上一个版本的 operations 路径继续跳转。身份与权限、系统运维、审计日志和前端资产的页内目录与系统设置共享左右栏布局，窄内容区上下排列，待人工验收。

P06-FE-04 以 `VERIX_ORBIT_Platform_Admin.html` 为参考，完成 [ORBIT 平台管理统一页面母版](docs/design/PAGE-PATTERNS.md#orbit-平台管理布局模板)及四模块预览，登记于「前端资产 → 页面模板」。样板展示指标、筛选、表格、状态、抽屉、健康卡片和设置表单。示例操作只在预览内生效。首版登记完成。

前端 check（含 187 个资产校验）、build 及 UI 治理测试 12 项通过。Chromium、Firefox、WebKit 共 6 项专项通过，覆盖资产入口、搜索、状态筛选、抽屉焦点恢复和本地配置示例。Playwright Chromium 使用隔离会话检查 1440px 深浅主题和 390px 英文布局，无页面级横向溢出或控制台错误。真实账户业务流程、正式视觉基线和向常驻环境晋升待后续批次。

P06-FE-04 按维护者指定的 HTML 演示改造正式管理页。全局侧栏统一为「平台管理」，页内共用八个按权限显示的视图入口。用户页复用现有接口展示指标、筛选、表格或卡片和详情抽屉。Chromium 使用隔离会话及接口测试数据核对双主题、390px 布局、单一入口、权限裁剪、路由和焦点恢复。资产预览专项与六档宽度检查通过。真实业务写入与正式视觉基线待验证。

P06-FE-04 以 Home 和 Platform Admin 两份 HTML 为参考统一 Global App Shell，登录后首页接入真实项目列表、权限、注册资产数和系统健康。最近访问按账号存于本机，展示前重新校验权限和项目可见性。系统监控、执行记录、定时调度、审计日志和平台配置统一归入系统设置分组。首页和外壳已登记到前端资产，等待人工视觉验收。

前端检查、188 项资产校验、构建及 33 项治理与模块测试通过。Chromium 完成 12 项工作台与资产预览专项，六档宽度专项复验通过。双主题和 390px 截图来自本机 8080 的隔离接口测试会话，正式视觉基线未更新。

ORBIT Home 按原 Demo 收紧首屏间距，调整双栏间隔、最近访问行、指标卡和工作区卡片样式。前端静态检查通过，视觉由维护者审阅。

ORBIT Home 改为占满可用内容宽度，工作区快捷卡片换行后铺满当行。前端检查及 Chromium 六档宽度检查通过。

P06-FE-04 将已登录页面统一为单一全局侧栏及顶部工具栏。平台管理合并至侧栏，系统设置子入口保留原 URL 与权限，窄屏通过抽屉访问。前端静态检查及 Chromium 工作台与宽度专项 10 项通过，视觉基线待人工验收。

P06-FE-04 按 ORBIT Home Demo 调整全局侧栏。桌面收起 68px、展开 208px，使用紫色选中标记、分隔线及底部平台管理。现有入口按权限显示，窄屏复用导航抽屉。前端检查及 Chromium 工作台 9 项通过。

全局侧栏的「平台管理」按钮采用纯图标展示，组件保留无障碍名称和展开内容。前端检查与 Chromium 导航专项通过。

P06-FE-05 将全局侧栏收敛为单一纵向导航：工作台、项目置顶，平台管理与开发工具按域折叠，平台子入口按身份与权限、系统设置分组回到侧栏，平台页不再提供页内左侧目录。类型、ESLint、格式、资产清单、55 项前端测试及 8080 Chromium 交互验证通过。E2E 集成复跑与 4 张视觉基线待人工确认。 [实施报告](docs/progress/p06-fe-05.md)

FE2-00 完成 Frontend 2.0 Phase 00 清理：归档 Frontend 1.0 到 `archive/frontend-v1-20261207` 与标签 `frontend-v1-archive-20261207`（提交 `d86681f`），在 `feat/frontend-v2` 删除 227 个旧前端受控文件及旧 UI 门禁，保留后端、数据库、API/OpenAPI、认证权限、部署入口和最小占位入口。清理后前端 check/单测/构建、OpenAPI 契约检查、后端 32 项测试、Ruff/格式/Pyright/Import Linter、Alembic head 与漂移检查、真实 API 冒烟均通过；全量 `make ci` 未执行。待人工验收，未进入 Phase 01。 [清理报告](docs/progress/fe2-00.md)

FE2-01 完成 Frontend 2.0 Phase 01 设计系统与工程基座：建立语义 Token 与深色/浅色主题、防闪烁初始化、17 个公共组件及登记、Fetch API 客户端、认证会话与 RequireAuth、React Router 路由、Error Boundary、开发专用 Playground；前端 check、32 项单测、生产构建、三浏览器 12 项 E2E、axe WCAG AA、深浅视觉基线与后端回归通过。生产构建不注册 `/design`。待人工视觉与工程验收，未进入 Phase 02。 [实施报告](docs/progress/fe2-01.md)

FE2-02 完成 Frontend 2.0 Phase 02 登录页与认证流程：独立 Auth Layout（桌面 52/48、移动端单列、表单 420px、52px 控件）、真实 `/identity/login` 对接、会话恢复、过期提示、退出、内部重定向防护、加载/重复提交/错误/网络/服务器状态和双主题；新增 Auth Layout 与 xl 控件变体登记。前端 49 项单测、三浏览器 E2E、axe、深浅桌面/移动视觉基线与隔离真实登录联调通过。待人工视觉与工程验收，未进入 Phase 03。 [实施报告](docs/progress/fe2-02.md)

FE2-02.5 完成 Frontend 2.0 Color System V2.1：将全局 Token 迁移为暖沙陶灰 × 焦糖浓棕 × 电光青柠，新增品牌区高对比文字、链接/焦点、主操作边界和独立成功/失败/警告/信息/运行/中性状态色；更新按钮、输入、表单、标签、提示、Toast、Checkbox 与登录页/Auth Layout，保留登录布局与认证逻辑。新增 58 项对比度检查与旧色扫描门禁，深浅 Playground、登录桌面/移动端视觉基线与前后对比截图已生成；真实登录回归通过。待人工视觉验收，未进入 Phase 03。 [实施报告](docs/progress/fe2-02.5.md)

FE2-02.5.1 完成登录页品牌区 Editorial 极简优化：完全移除圆形/三角/十字等几何背景，桌面布局改为 42/58，Logo 保留左上，品牌文案垂直居中，主标题拆为两行并分别使用品牌区主要文字与电光青柠；保留产品定位、辅助文案和底部“精密工程 · 智能协作”。右侧表单、认证流程、Color System V2.1、响应式与主题不变；真实登录回归通过。待人工视觉验收，未进入 Phase 03。 [实施报告](docs/progress/fe2-02.5.1.md)

FE2-03 完成 Frontend 2.0 Phase 03 全局应用框架与首页：建立焦糖单侧栏（248/64px，折叠持久化）、60px 顶栏、面包屑、用户菜单、可选上下文面板、登录保护路由与权限导航配置；首页采用低密度非对称个人工作台，接入真实当前账号、项目列表与任务列表（当前账号处理中任务），区分加载/空/无权限/接口异常/未接入，快捷入口仅保留可执行操作与开发预览，最近访问使用本地导航历史。新增 AppShell、PageHeader、PageSection 并登记。登录页未修改。待人工验收，未进入 Phase 04。 [实施报告](docs/progress/fe2-03.md)

FE2-03.1 完成 Frontend 2.0 Modern Workspace 视觉升级：App Shell 改为 12px 内嵌布局，焦糖侧栏与主工作区使用 16px 圆角 Surface 和发丝边界；新增 surface.app/workspace/content/hover 语义层；导航选中态改为低对比底、青柠文字/图标与左侧标记，折叠改为紧凑图标；首页重组为品牌欢迎区、真实数据指标、我的工作、工作记录与最近访问、能力边界，移除账号/权限/开发预览等非主要内容，合并为单一刷新操作，空状态使用紧凑变体。登录页、认证、路由、权限与接口不变。待人工视觉验收，未进入 Phase 04。 [实施报告](docs/progress/fe2-03.1.md)

FE2-03.2 完成 Visual Refinement：降低主工作区棕色浓度并重排 Surface 色阶（app/workspace/content/hover），移除 App Shell 外层边框与重复容器边界，欢迎区改为开放式 36px 排版且用户名不再使用青柠，统计指标集中为带 VERIX 标识的横向模块，工作记录改为轻量时间线，空状态压缩为单行紧凑变体，正式首页移除能力边界/开发说明，设计系统仅保留受控开发入口。登录页、认证、路由、权限、真实数据与业务逻辑不变。待人工视觉验收，未进入 Phase 04。 [实施报告](docs/progress/fe2-03.2.md)

FE2-03.3 完成 Modular UI & Spatial Hierarchy：按候选基线重建 Surface 色阶（应用 #1D1B18、工作区 #292622、标准 #38342E、提升 #454039、品牌 #51392B、弱边框 #5B5145），建立 Standard/Feature/Subtle/Open/Elevated 五种容器；恢复顶栏轻量分隔线与独立侧栏，首页改为 Bento Grid：开放式欢迎、三个独立指标模块（可见项目 Feature、处理中任务 Standard+信息蓝图标、工作记录 Standard+青柠图标）、我的工作、工作动态时间线和紧凑最近访问；正式导航移除开发工具入口。登录页、认证、路由、权限、真实数据与后端不变。待人工视觉验收，未进入 Phase 04。 [实施报告](docs/progress/fe2-03.3.md)

FE2-04 完成 Frontend Design System V2.3 基线固化：以已验收 Phase 03.3 实际代码/页面为准，固化 Color System V2.1、五种 Surface 容器、App Shell、排版/间距/边框/时间线/动效规范、路由与模块边界、页面路线和 AI 约束；建立登录/首页/Playground 共 15 张深色/浅色/1440/1920/响应式视觉基线。只固化，不重新设计登录页/首页。待验收。 [实施报告](docs/progress/fe2-04.md)

FE2-05.1 完成系统设置/用户管理：复用 App Shell 新增系统设置二级导航与用户管理页面，接入真实 `/identity/users`、`/identity/roles`、`/identity/members/*`、一次性凭据重置与 `/recover`；实现用户列表/搜索/状态筛选/分页、详情、新建、编辑、角色分配、启停、密码重置、权限/空/异常状态与操作确认。前后端权限最终由服务端裁决；新建/重置不提交明文密码，只提交 CSPRNG 原码的 SHA-256 摘要。角色/权限页面未创建空壳路由。待人工验收。 [实施报告](docs/progress/fe2-05.1.md)

FE2-05.1.1 完成全局导航与管理页视觉精修：建立 Navigation Registry 与 Global Navigation + Module Navigation + Page Navigation 三层结构；侧栏仅一级模块，系统设置为独立模块，移除树形下拉，用户管理通过主工作区的 ModuleTabs 切换；面包屑按真实路由生成。用户管理采用 ManagementPage 模式，统一 PageHeader/MetricOverview/DataToolbar/DataTable/Pagination；搜索框去除重复边框，角色使用后端真实名称和 RoleBadgeList 溢出，筛选改为 SegmentedFilter，表格列宽/行高/刷新/Tooltip/行操作统一。登录页、首页、权限模型、后端接口和品牌色未修改。待人工验收。 [实施报告](docs/progress/fe2-05.1.1.md)

FE2-05.1.2 完成 Management UI Polish：ModuleLayout 保留模块横向导航并移除模块页头；侧栏分组“系统设置”下模块入口为“用户与权限”，用户业务区使用 h1“用户账号”并承载新建操作；指标区使用 Feature 总量模块 + Standard 本页统计并压缩高度；搜索支持防抖/回车/清除且避免重复请求；DataTable 固定列宽、56px 行高、独立表头 Surface、14px 正文、字母头像与后端真实角色标签；移除重复搜索边框、技术性说明，收敛分页/刷新/Tooltip/行操作。将全局 `:focus-visible` 收窄到交互元素，消除应用外围异常绿色焦点边框，保留键盘焦点。登录页、首页、导航结构、品牌色、权限与接口不变。待人工验收。 [实施报告](docs/progress/fe2-05.1.2.md)

FE2-06 完成角色管理、权限管理与用户角色联动：新增真实角色元数据/状态/显示名称、角色搜索筛选分页、角色详情与关联用户、权限分组授权、状态与删除保护、权限目录/模块分类/关联角色反查；用户角色分配接入真实启用角色，停用角色立即退出有效授权。新增 `permission:read` 权限并迁移内置角色授权；所有写操作服务端事务、内置角色/最后超级管理员/绑定角色保护、审计记录。前端新增 `/app/settings/roles`、`/app/settings/permissions` 与 ModuleTabs，深浅主题和响应式适配。待人工验收。 [实施报告](docs/progress/fe2-06.md)

Phase 02.1 Visual Enhancement 完成全局视觉系统升级：Color System V2.2 引入深岩暖灰/矿物陶灰/焦糖/青柠/冰川蓝 45/25/16/8/6 构成，补齐 Action/Information/Success/Warning/Danger/Intelligence 完整语义 Tokens；新增五级 Surface、语义 MetricCard 7 种变体，用户/角色/权限卡片不再同底色；权限目录独立分类 Surface、模块语义标签、受保护琥珀标签、信息蓝详情动作，表头/行悬浮/选中态强化；登录、首页、用户、角色、权限深浅主题同步。原有业务、导航、权限、接口未改。待人工验收。 [实施报告](docs/progress/fe2-02.1.md)

Phase 05–06 Platform Settings 完成个人设置与系统设置：个人设置从账号菜单进入，接入真实资料、密码、会话/登录记录、主题与有效权限；系统设置使用左侧平台设置分类，接入真实系统配置、登录安全阈值、审计查询/详情/导出、平台任务、调度、健康/任务服务状态、版本与公开默认信息。新增能力矩阵、阻塞清单、未保存离开保护、深浅主题/响应式/axe 与真实集成回归。既有用户/角色/权限保持。待人工验收。 [能力矩阵](docs/progress/settings-capability-matrix.md)

ORBIT-LOGIN-01 按 ORBIT Experience System 3.0 重建登录页：编辑式 58/42 双区、原创 SVG 验证轨道与四阶段概念、身份验证面板、真实主题/减少动效、Caps Lock、帮助弹层与完整错误/加载/响应式状态；保留真实认证、会话、CSRF、内部重定向与错误映射，不修改后端和其他页面。新增认证语义 Token 与 BrandMark；98 组对比度、87 项单测、三浏览器 48 项登录 E2E、Chromium 全量 53 项、4 张视觉基线及生产构建通过。dev 库无账号，维护者本次选择跳过 L08，真实成功链路待补验；进入人工视觉与交互验收。 [实施报告](docs/progress/orbit-login-01.md)

ORBIT-HOME-01 按 ORBIT 3.0 Home Workspace 重建首页：65:35 Bento（工作概览/运行状态/快捷访问/最近动态）、真实项目与处理中任务计数、`system:read` 健康摘要、`audit:read` 审计动态与任务动态回退、授权入口命令面板（Ctrl/⌘K）、按账号隔离的最近访问与共享 profile 去重。平台全事件趋势因无聚合 API 移除，首屏采用有明确口径的真实任务趋势；未改后端与其他页面。112 组对比度、97 项单测、首页 16 项 Chromium E2E、Firefox/WebKit 32 项、全量 Chromium 60 项、9 张视觉基线及生产构建通过；H24 待人工确认，真实账号联调待补验。 [实施与验收](docs/progress/orbit-home-01.md)


ORBIT-ACCESS-01 按 ORBIT 3.0 Page 03 将用户/角色/权限合并为统一工作区：`/app/settings/{users,roles,permissions}` 共用 `AccessWorkspacePage`，一页一标题、三张真实摘要（用户 limit=1 全量 total、角色 stats、权限完整目录）、统一分段、列表+右侧 Inspector；原有新建/编辑/启停/删除/角色分配/权限配置/重置密码与后端保护全部保留。增加 DataTable 行选择、Ctrl/⌘K 聚焦搜索、关联 `q+focus` 自动选中、按用户分键的 sessionStorage 查询/分页/选中/滚动恢复；用户有效权限因后端无聚合接口保持 N/A，不用角色并集推断。23 PASS / 1 N/A；单元 97、全量 Chromium 60、访问三浏览器 39、视觉 43、构建与对比度通过；待人工验收。 [实施与验收](docs/progress/orbit-access-01.md)

ORBIT-PERSONAL-01 按 ORBIT 3.0 Page 04 重建个人设置为 Personal Studio：单 h1、210px 局部导航、身份概览、资料表单、sticky 未保存操作栏、密码真实规则与确认、深/浅/跟随系统实时预览、会话/登录记录、按模块分组的只读有效权限，并保留账号菜单入口。新增 ThemeProvider system/preview 能力与 CommandPalette 可选 kicker；页面级 useBlocker 自定义放弃对话框，Ctrl/⌘S、Ctrl/⌘K。真实边界：无邮箱/头像/密度/时区/设备名，不展示假入口。23 PASS / 1 N/A；单元 97、全量 Chromium 64、设置三浏览器 20、视觉 43、LCP 56–68ms/CLS 0；真实账号与多设备待补验。 [实施与验收](docs/progress/orbit-personal-01.md)

ORBIT-DEEPBLCK-01 完成 Deep Black 全局深色主题：Surface 0–4 调整为 #10110F/#151613/#1D1F1B/#262823/#30332C，侧栏 #35271F，边框 subtle/default/strong #2B2E27/#34382F/#454A3F，文字 #F0F1EB/#B5BAAF/#92988C；功能色与浅色主题不变。覆盖登录、首页、用户与权限、个人设置、系统设置、全局壳、表格/表单/弹窗/抽屉/Toast/骨架及交互态；33 张深色页面前后截图平均亮度 46.5→30.4，深色像素 60.5%–93.3%。43 张视觉、112 组对比度、全量 Chromium 64 通过。控件边界为避免 3:1 失败使用 #6E7566。待人工验收。 [实施与验收](docs/progress/orbit-deepblack-01.md)

ORBIT-SYSTEM-01 将系统设置统一为 System Console：`/app/platform` 默认运行状态，七个真实平台分类共用局部导航/页头/权限守卫；运行状态 Bento（健康、依赖、任务服务、最近审计、快捷入口）、配置主表单+右侧状态/差异确认/409 草稿保护、审计/任务/调度列表+Drawer Inspector、系统信息只读。侧栏「平台设置」更名「系统设置」，用户与权限保持独立。24 PASS / 1 N/A（无历史指标趋势）/ 1 NOT RUN（人工验收）；单元 97、全量 Chromium 69、设置三浏览器 30、视觉 43、LCP 56–60ms/CLS 0。真实账号/多服务联调待补。 [实施与验收](docs/progress/orbit-system-01.md)

PHASE-07.0 完成只读平台基础盘点并建立 `docs/progress/phase-07/` 六份报告。实际基座：React 19/Vite/TS/CSS Modules/React Router/Fetch；39 公共组件+5 布局；44 OpenAPI paths/56 operations/24 权限；97 单元、33 后端、69 Chromium、30 设置跨浏览器、43 视觉通过。主要缺口：Linux 视觉基线缺失、配置默认值未消费、config:update 与 super_admin 不一致、弹层焦点陷阱、155 处非 Token 字号、覆盖率 43.72%/57%、Task submit/SSE/Projects 未闭环。未修改业务代码，等待 07.1 授权。 [Foundation](docs/progress/phase-07/VERIX_Platform_Foundation_Audit.md)

PHASE-07.0.1 完成工程基线治理：168 个文件/145 条工作树变更全部归类，提交计划待授权；测试基线绑定分支/HEAD/源码/测试 SHA；前端 97 单元、Chromium 69+3 skip、设置跨浏览器 30、darwin 视觉 43、后端 33、覆盖率 43.72%/57%；技术栈与组件文档已按实际修正。Linux 视觉 BLOCKED（无法获得 Ubuntu 24.04 x86_64 + Playwright 浏览器等效环境），未复制 macOS、未改业务代码。 [报告](docs/progress/phase-07/VERIX_Phase0701_Engineering_Baseline.md)

PHASE-07.0.1-R 完成基线固化审查：169 文件/145 条全分类，待提交集合 Gitleaks 0；42 张 macOS 基线差异图与清单已生成，人工确认待完成；platform-layout 删除已证明无引用、由 SystemConsoleLayout 替代；本地 commit/push 未执行；Linux 视觉仍 BLOCKED。当前不建议进入 07.0.2。 [Finalization](docs/progress/phase-07/VERIX_Phase0701_Finalization_Report.md)

PHASE-07.0.2 完成基础配置契约治理：新增 PlatformConfigProvider，接通 default_theme/default_density/platform_name；default_locale 仅 zh-CN（en-US 禁用/回退，PARTIAL）；前端 config:update 与 super_admin 语义统一；新增 FocusTrap/菜单键盘/Breadcrumb/快捷键/离线提示及 task submit。当前 107 单元、71 Chromium/3 skip、136 全量跨浏览器/12 skip、43 视觉、后端 33/57%；工作树未提交。Linux 视觉仍 BLOCKED。 [契约矩阵](docs/progress/phase-07/VERIX_Configuration_Contract_Matrix.md) [报告](docs/progress/phase-07/VERIX_Phase0702_Foundation_Contract.md)

VERIX-OPT-01 完成入口拆包、日期格式化复用、任务状态探针并行化及文档清理。维护者于 2026-12-09 接受当前结果并授权固化为 `v0.1.0` 基础平台源码基线。安全门禁、原生 Linux AMD64 和首个业务模块准入仍按验收标准跟踪。 [性能与工程验证](docs/progress/verix-optimization.md)

AIHUB-PAGE-01 实施 AI Hub Workspace Overview V3：新增 `/app/ai` 与 AI Hub 专属分组导航、AI First 主舞台、使用/创建双模式、Intelligence Core、真实项目与最近构建/使用/编辑、独立区块加载/空态/失败/403、项目切换隔离、深浅色/1280/390px/长名称/键盘与 axe。能力发现/执行/Builder 因后端 Capability 列表契约缺失及 Page 02–04 未交付而 BLOCKED；未新增后端接口、未提交、未开始 Page 02。 [实施与验收](docs/progress/ai-hub-page-01.md)

AIHUB-PAGE-02 实施 AI Builder Studio V3：My Workspaces、Build/Edit/Debug 共享工作空间、真实 Builder 消息/SSE/取消、Agent 草稿编辑与版本比对、Debug Console、Release Plan/Quality 展示，并将 Page 01 构建入口与最近构建接入真实 Studio。真实 UI 创建/保存/取消/重命名/归档/项目切换通过；真实 AI 构建、草稿调试、计划生成与发布因无模型/Worker 未消费 BLOCKED。未提交、未开始 Page 03。 [实施与验收](docs/progress/ai-hub-page-02.md)
