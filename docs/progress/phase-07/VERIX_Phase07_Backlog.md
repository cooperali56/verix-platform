# VERIX Phase 07 建设 Backlog

日期：2026-12-08
来源：[Platform Foundation Audit](VERIX_Platform_Foundation_Audit.md)、[Component Inventory](VERIX_ORBIT_Component_Inventory.md)、[Interaction Matrix](VERIX_Global_Interaction_Matrix.md)、[State Matrix](VERIX_Global_State_Matrix.md)、[Backend Coverage](VERIX_Backend_Capability_Coverage.md)。

优先级：P0 阻断/高风险；P1 本阶段应完成；P2 后续优化。
状态：READY/IMPROVE/MISSING/DUPLICATE/BLOCKED 沿用盘点；本文件是计划，不是实现结果。

## 1. 优先级总表

| ID | 问题 | 影响 | 风险 | 优先级 | 阶段 | 状态 |
|---|---|---|---|---|---|---|
| FND-01 | Linux 视觉基线缺失，CI `make visual` 平台路径失配 | CI 视觉门禁不可用 | 高 | P0 | 07.6 | BLOCKED |
| FND-02 | 配置默认值只写不消费 | 主题/语言/密度/平台名设置无效 | 高 | P0 | 07.5 | IMPROVE |
| FND-03 | 配置写权限前端/后端不一致 | 非超管 config:update 保存 403 | 高 | P0 | 07.5 | IMPROVE |
| FND-04 | 弹层/菜单焦点陷阱与键盘模型缺失 | 键盘/读屏不可用风险 | 高 | P1 | 07.1 | IMPROVE |
| FND-05 | Breadcrumb 缺当前页/aria-current 错位 | 导航语义错误 | 中 | P1 | 07.1 | IMPROVE |
| FND-06 | 155 处非 Token 字号、14 处直接颜色 | 视觉漂移 | 中 | P1 | 07.4 | IMPROVE |
| FND-07 | Chart Token 缺失、健康环/指标卡重复 | 资产不可复用 | 中 | P1 | 07.3/07.4 | DUPLICATE |
| FND-08 | CtrlK 等快捷键分散在 4 个页面 | 行为不一致/冲突 | 中 | P1 | 07.1 | DUPLICATE |
| FND-09 | 7 个公共组件无生产使用/仅 Playground | 资产库名不副实 | 中 | P1 | 07.3/07.4 | IMPROVE |
| FND-10 | 500/离线/全局过期无专用状态 | 异常体验不一致 | 中 | P1 | 07.2 | MISSING |
| FND-11 | 覆盖率 43.72% 前端 / 57% 后端 | 回归风险 | 中 | P1 | 07.6 | IMPROVE |
| FND-12 | 单 JS 543.60 kB，应用路由未拆包 | 首屏/弱网性能 | 中 | P2 | 07.6 | IMPROVE |
| FND-13 | 技术栈/组件/ModuleTabs 文档漂移 | 误导后续建设 | 中 | P2 | 07.3/07.4 | IMPROVE |
| FND-14 | task submit/SSE/projects 未闭环 | 能力覆盖被高估 | 中 | P2 | 07.5 | MISSING/EXCLUDED |
| FND-15 | 视觉只覆盖页面，组件状态/交互状态不足 | 局部回归 | 中 | P1 | 07.2/07.6 | IMPROVE |
| FND-16 | 工作树 159 个未提交文件（07.0.1 时 168） | 审计/回滚/CI 可重复性 | 高 | P0（流程） | 07.1 前 | BLOCKED |
| FND-17 | 审计搜索是 exact action，不是自由文本；无 actor/time UI | 运维检索效率/与 Demo 差异 | 中 | P1 | 07.5 | IMPROVE |
| FND-18 | 页面详情四套实现（Access/平台 Inspector/Schedule Drawer/HelpDialog） | 交互/样式分叉 | 中 | P2 | 07.4 | DUPLICATE |
| FND-19 | 单测无 404/离线/焦点陷阱覆盖 | 状态回归 | 中 | P1 | 07.2/07.6 | MISSING |
| FND-20 | 安全扫描/真实集成未执行 | 发布风险未知 | 高 | P0 | 07.6 | BLOCKED（未验证） |

## 2. 逐项建议

### FND-01 Linux 视觉基线
- 现状：`playwright.config.ts` 使用 `{platform}`；仅 `e2e/visual-baselines/darwin/` 43 张；CI Ubuntu `make visual`。
- 影响：Linux CI 找不到基线，视觉门禁无法作为合并条件。
- 建议：在固定 Linux runner 生成 `linux/` 基线；建立“基线更新仅在指定 runner”流程；为字体/浏览器差异设阈值；不要用 macOS 图替代。
- 文件：`apps/frontend/playwright.config.ts`、`apps/frontend/e2e/visual-baselines/linux/`、`.github/workflows/quality.yml`。
- 验收：Ubuntu CI 执行 43 视觉通过；基线更新有 PR 说明；无本地临时图。
- 阶段：07.6。

### FND-02 配置默认值消费
- 现状：`/system/defaults` 只在 About 展示；ThemeProvider 默认 dark/localStorage；locale/density 无应用逻辑；`platform_name` 品牌硬编码 VERIX。
- 影响：系统参数保存后对默认体验无效，形成“配置假闭环”。
- 建议：启动前/登录后读取公开 defaults；在无本地偏好时应用 default_theme；明确 locale/density 是否本阶段实现（无 i18n/密度系统则标记 BLOCKED，不伪造）；`platform_name` 用于品牌/标题或明确只读元数据。
- 文件：`modules/platform/api.ts`、`design-system/theme.tsx`、`app/app.tsx`、品牌组件。
- 验收：新会话无本地偏好时使用服务端 default_theme；修改后刷新生效；locale/density 有真实消费或明确不承诺。
- 阶段：07.5。

### FND-03 配置写权限一致性
- 现状：`config-section.tsx` 仅 `config:update`；`main.py` 更新要求 `super_admin`。
- 影响：自定义角色可编辑但保存 403；权限 UI 失真。
- 建议：前端使用明确的 super_admin/`is_admin` 约束或后端新增可读能力标志；最稳妥是后端契约暴露 `can_update`/`can_manage`；不要扩大 super_admin 语义。
- 验收：非超管 config:update 只读并说明原因；超管可写；403 不回归。
- 阶段：07.5。

### FND-04 焦点陷阱/菜单键盘
- 现状：Drawer/ConfirmDialog 初始 focus+Escape+恢复但无 Tab trap；UserMenu/RowActionMenu 无方向键；移动 Sidebar 无 Escape/trap。
- 建议：新增 `useFocusTrap`/`FocusTrap`；菜单统一 Arrow/Home/End/Escape/外点/触发器恢复；移动导航 aria-modal/Escape；保留现有视觉。
- 验收：axe 通过 + 键盘 E2E（Tab 循环、Escape、方向键、焦点归还）。
- 阶段：07.1。

### FND-05 Breadcrumb
- 现状：`Breadcrumbs` 只渲染 group/module；`aria-current` 在 module。
- 建议：group > module > page；末项 aria-current=page；无 page 时 module 为当前；单测/E2E。
- 阶段：07.1。

### FND-06 Token 执行
- 现状：155 处 raw font-size；14 处 hex/rgb；主题预览 11 处。
- 建议：先建 typography scale 映射（10/11 小字是否保留为 caption/dense token）；批量替换页面字号；主题预览抽变量或标注例外；不改变已验收视觉，逐步等价替换。
- 验收：无未登记 raw font-size；视觉 43 不变；contrast 通过。
- 阶段：07.4。

### FND-07 Chart/健康环/指标卡
- 现状：首页趋势图/健康环、平台健康环、指标卡均为页面私有；无 chart token。
- 建议：07.3 先定义 Chart tokens/Chart primitives，07.4 抽 HealthRing/Metric；优先保证真实数据/空态/可访问名称，不引入图表库除非需求证实。
- 阶段：07.3/07.4。

### FND-08 快捷键
- 现状：Home、Account 4 sections、Access、System 各自 document keydown。
- 建议：ShortcutProvider/useShortcut；定义 CtrlK、`/`、Escape 优先级；避免输入框冲突；页面只注册语义动作。
- 验收：全局 CtrlK 一致；单页不重复监听；E2E。
- 阶段：07.1。

### FND-09 孤儿组件
- 现状：PageHeader、WorkspaceHero、Timeline、FilterGroup、ManagementPage、MetricOverview 无生产使用；MetricCard 仅 Playground。
- 建议：07.3 决定采用/删除/保留；优先迁移 PageHeader/Metric/FilterGroup；不要继续在文档中把它们算作已交付能力。
- 阶段：07.3/07.4。

### FND-10 全局状态
- 现状：无专用 500/offline/global expired；错误模式分散。
- 建议：StatusPage/ErrorState 扩展；offline banner；统一 section failure；session policy 决策；状态矩阵测试。
- 阶段：07.2。

### FND-11 覆盖率
- 现状：前端 lines 43.72%、backend 57%；后端目标 80%。
- 建议：07.6 不以总覆盖率代替关键路径；优先补 Auth/RBAC/配置/审计/任务/调度/错误/权限；前端补 hooks/guards/页关键分支；设合理阈值而非追数字。
- 阶段：07.6。

### FND-12 Bundle
- 现状：单 JS 543.60 kB/gzip 162.16；应用页面同步导入。
- 建议：路由级 lazy（平台七视图、Access 三视图、账号 sections）；保持首屏 shell；测量 LCP/请求；不要牺牲首屏可用性。
- 阶段：07.6。

### FND-13 文档漂移
- 现状：tech stack 写 Tailwind/shadcn/TanStack/Zustand/Axios/i18next/Storybook/MSW；实际不同；ModuleTabs 非生产；Toast 登记名不符。
- 建议：以实际依赖重写技术栈/组件清单；将“规划候选”与“当前实现”分栏；ModuleTabs 标为 archived/仅测试；Toast 改为 ToastProvider。
- 阶段：07.3/07.4。

### FND-14 未闭环后端
- 现状：task submit/SSE、projects create/detail、frontend_asset、roles detail、me 未接。
- 建议：逐项决定接入/保留/排除；不把后端存在当作前端能力；业务项目保持 EXCLUDED。
- 阶段：07.5。

### FND-15 状态/视觉测试
- 现状：43 视觉以页面为主；组件状态/交互状态覆盖少；无 Linux；无 404/offline 专项。
- 建议：07.2 状态矩阵；07.3 组件状态；07.6 视觉/axe/键盘回归。
- 阶段：07.2/07.6。

### FND-16 工作树管理
- 现状：HEAD 为 Phase05–06；盘点时 159 个文件，07.0.1 报告写入后 168 个文件/145 条。
- 影响：Phase 07 盘点/回归不可复现，回滚困难。
- 建议：在进入 07.1 前由用户确认提交/分支策略；本阶段不擅自提交。冻结审计快照哈希。
- 阶段：07.1 前（流程）。

### FND-17 审计检索
- 现状：后端 exact action/module/actor/start/end；前端只有动作输入、结果、更多筛选；无 actor/time；占位文案“搜索动作”。
- 建议：07.5 增加后端 `q`（action/module/actor 模糊）或前端明确“精确筛选”；补 actor/time UI；保持审计只读。
- 阶段：07.5。

### FND-18 详情呈现
- 建议：定义 Inspector/Drawer 使用规范：数据工作区固定 Inspector；短表单/编辑 Drawer；不要四套自写容器。
- 阶段：07.4。

### FND-19 状态测试
- 建议：404/500/offline/timeout/403/partial；焦点陷阱键盘；Linux 视觉。使用现有 Playwright，不新增测试框架。
- 阶段：07.2/07.6。

### FND-20 未验证安全/集成
- 建议：07.6 在隔离 Compose 运行 `make ci`/`ci-integration`/security；记录真实结果；不在本阶段执行破坏性扫描。
- 阶段：07.6。

## 3. Phase 07.1–07.6 建议范围

### 07.1 全局公共交互优化
FocusTrap、Menu/Select/Popover/Tooltip、ShortcutProvider、Breadcrumb、移动导航、路由 loading/transition。**不重写** Button/Input/DataTable/Toast 核心。

### 07.2 全局状态建设
StatusPage/ErrorState 扩展、offline/session 策略、统一局部失败与 mutation 状态、状态矩阵测试。**不新增状态库**。

### 07.3 ORBIT Design Lab
在现有 Playground 与 `docs/design` 上建立组件状态实验室/Storybook（需用户确认依赖）；覆盖 39 组件/5 布局、Chart、HealthRing、Inspector、深浅/窄屏/axe。**不复制页面**。

### 07.4 视觉与体验一致性
Token 采用、Chart tokens、主题预览例外、PageHeader/Metric/HealthRing/Inspector 统一、孤儿组件处置、文档同步。**不改已验收视觉方向**，等价替换。

### 07.5 功能与权限验收
配置默认值消费、super_admin 语义、审计检索/actor/time、任务 submit/SSE、项目边界、真实账号。**不新增业务页面**，以现有契约为准。

### 07.6 全平台综合回归
Linux 基线、三浏览器全量、后端集成、安全扫描、覆盖率、路由拆包、CI。**不以本地 macOS 结果替代 CI**。

## 4. 执行顺序与停止点

1. 先解决流程基线（FND-16）与 Linux 视觉（FND-01），否则后续回归不可比。
2. 07.1/07.2 先做公共交互/状态，避免页面继续分叉。
3. 07.3/07.4 在交互稳定后治理资产/视觉，避免重复改页面。
4. 07.5 做真实功能/权限闭环。
5. 07.6 最后全量回归，不以“已有 69/43 通过”替代 CI 真实结果。

本盘点到此停止；未进入 Phase 07.1 实现，未修改业务代码。
