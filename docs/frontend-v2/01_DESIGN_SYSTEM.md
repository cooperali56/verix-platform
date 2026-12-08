# Phase 03.3 — VERIX Color System V2.1 / Modular UI

## 已确认的视觉方向
暖沙陶灰 × 焦糖浓棕 × 电光青柠（视觉构成原则约 70% / 22% / 8%，非强制像素比例）；智能科技风但避免 AI 模板感；默认深色、支持浅色持久化；低密度，中文；单侧边栏 + 按需二级导航。AI 使用同一视觉语言，不设紫色 AI 专属主题。禁止常规页面使用霓虹、装饰性渐变、玻璃拟态、堆叠卡片和无意义英文标语。

废弃原鼠尾草绿单色系与石墨暖铜候选方案。原色值不得在新页面、新组件或新文档中继续使用。

## 主题令牌

| 语义 Token | Dark | Light |
|---|---|---|
| bg.canvas | #292622 | #F7F2E9 |
| bg.sidebar | #432E23 | #805538 |
| bg.surface | #38342E | #FCF8F1 |
| bg.hover | #403B35 | #E8DFD1 |
| surface.app | #1D1B18 | #F4EEE5 |
| surface.workspace | #292622 | #F7F2E9 |
| surface.content | #38342E | #FCF8F1 |
| surface.subtle | #312E29 | #F0E9DE |
| surface.elevated | #454039 | #FFFDF8 |
| surface.feature | #51392B | #805538 |
| surface.hover | #403B35 | #E8DFD1 |
| border.subtle | #554D43 | #D0C3B2 |
| border.weak | #5B5145 | #D8CCBA |
| border.hairline | 44% weak mix | 44% weak mix |
| border.control | #8C7D6D | #8C7D6D |
| text.primary | #F1EBE2 | #332B24 |
| text.secondary | #C2B5A5 | #685A4B |
| accent.default | #D0F65A | #D0F65A |
| accent.foreground | #22271A | #22271A |
| accent.hover | #DDFB83 | #B7DE3F |
| accent.active | #B7DE3F | #99BE2C |
| accent.border | #D0F65A | #526B16 |
| accent.auxiliary | #C9A181 | #805538 |
| link | #D0F65A | #526B16 |
| focus.ring | #D0F65A | #526B16 |
| on-brand | #F1EBE2 | #FFF8EF |
| on-brand-muted | #C2B5A5 | #F3E4D3 |
| on-feature | #F1EBE2 | #FFF8EF |
| on-feature-muted | #C2B5A5 | #F3E4D3 |

焦糖色导航/品牌区域使用独立的 `on-brand` 与 `on-brand-muted` 高对比文字 Token，不复用页面正文 Token。浅色主题青柠主按钮使用 `accent.border`（#526B16）深色边界。

## 状态语义色（独立于品牌青柠）

| 语义 | Dark | Light |
|---|---|---|
| success | #9ACB8D | #35602E |
| failure | #ECA99C | #92372E |
| warning | #E3B56A | #6E4610 |
| info | #A6C4DA | #2F5570 |
| running | #8FB8C8 | #2F5F6A |
| neutral | #C2B5A5 | #5E5043 |

状态背景与边框由对应状态色以低透明度派生；状态不得仅依赖色相表达。

## 对比度
目标 WCAG AA：普通文本 4.5:1，大文本 3:1，适用的非文本组件/焦点视觉信息 3:1。已计算的核心组合：

- 深色正文/页面背景 12.71:1；次要文字/页面背景 7.49:1。
- 浅色正文/页面背景 12.46:1；次要文字/页面背景 5.97:1。
- 主按钮文字/青柠 12.39:1；浅色青柠悬停 9.86:1、按下 7.11:1。
- 浅色链接/页面背景 5.42:1；深色链接/页面背景高对比。
- 焦糖品牌区高对比文字：深色 10.72:1；浅色 6.09:1。
- 工作区正文：深色 12.71:1；浅色 12.46:1。
- 标准容器正文：深色 10.43:1；浅色 13.12:1。
- 导航选中青柠：深色 10.52:1；浅色 5.70:1。
- 状态文字在 12% 状态背景上均 ≥ 4.5:1；控件边界对页面/内容面 ≥ 3:1。

完整逐项结果与失败项见仓库 `docs/progress/fe2-02.5-contrast.md`（82 项），可执行 `pnpm --filter @verix/frontend contrast:check` 复验。

## 尺寸及交互
4px 网格；间距 4/8/12/16/24/32/40/48/64px；页面边距 32px（大屏 40px、小屏自适应）；区块间距 32px；控件默认 40px、大号 48px、认证页 52px；控件/容器/弹窗圆角 6/8/12px，App Shell 与主要 Surface 使用 16px；基础设施控件保持原尺寸；顶部 60px，侧栏展开 216px、折叠 68px，导航行 42px；常规表格行 56px；AI 面板候选宽 400px，按需打开，窄屏采用覆盖式。低密度不限制日志和权限矩阵等高信息量场景的局部紧凑布局。
中文系统无衬线/思源黑体，英文数字 Inter 或系统字体，代码等宽；工作空间欢迎标题 36px、指标值 38px、区域标题 20px、内容标题 16px、正文 14px、辅助 12–13px。字体使用项目合法资源或系统回退，不为装饰加载外部字体。动效 120–200ms，尊重减少动效设置。所有颜色、尺寸及语义状态通过 token 或组件变体使用。Surface 按应用/工作区/内容/悬停递进；App Shell 使用 12px 外边距、12px 间隙与 16px 圆角。正式首页只使用一个横向指标 Surface，其余区块开放排版，不再层层套卡。

## Surface 规范

- `surface.app` 是应用底层；`surface.workspace` 是主工作区；`surface.content/subtle/elevated` 是三种普通内容层；`surface.feature` 是焦糖品牌分支。
- Standard Surface：独立背景、`border.weak`、12px 圆角；Feature：焦糖 `#51392B` / `#805538`、16px 圆角、on-feature 前景；Subtle：弱背景、可选弱边界、12px；Open：透明无边框；Elevated：提升背景、弱边框、16px 与浮层阴影。
- 禁止把所有业务模块统一成同一种容器，也禁止把容器全部取消；禁止 card-in-card。
- 外层 App Shell 不额外包裹卡片；业务模块以五种变体之一独立成层，栅格间距统一 16px。

## Typography 规范

- 欢迎标题 36px / 1.14 / -0.03em；指标值 38px / 1 / tabular-nums；区域标题 20px；内容标题 16px；正文 14px；辅助 12–13px。
- 标题使用 600 字重，说明使用次要文字色；用户名使用主要文字，不加青柠高亮或下划线。
- 数字统一 `font-variant-numeric: tabular-nums`，避免指标跳动。

## Border 规范

- 正式页面只保留发丝边界；不使用完整卡片外框、双线、粗分割线或阴影堆叠。
- 外容器无边框；内部指标之间、时间线、任务行、最近访问使用 44% `border.subtle` 混合的 `border.hairline`。
- 焦点环为 2px，不因减少边界而移除。

## Timeline 规范

- 1px 垂直连接线，7px 状态节点，节点外圈 3px 与工作区同色，避免连接线穿过节点。
- 节点颜色使用独立状态 Token；标题 13px，元信息 11px，最多展示 3 条近期记录。
- 时间线用于“工作记录”等低密度历史，不用于高信息量日志。

## Motion 规范

- 导航/任务行/最近访问使用 120ms 背景与颜色过渡；进度条使用 180ms；统一 `cubic-bezier(0.2, 0, 0, 1)`。
- 不使用位移动画、弹跳、发光或渐变闪烁；`prefers-reduced-motion` 下移除过渡。
- 悬停只改变背景/文字，不改变布局；焦点始终可见。

## 最小组件范围
Phase 03.3 公共组件包括主题 Provider、Button、Input、PasswordInput、Label、FormField、Link、Checkbox、Icon、Spinner、Alert、Toast、Skeleton、EmptyState（含 compact）、Surface、Metric、WorkspaceHero、Timeline/TimelineItem、PageHeader/PageSection；建立组件展示和双主题预览（开发专用，不作为正式业务路由）。组件覆盖 hover/focus/disabled/loading/error。不要提前实现完整表格、权限矩阵、流程画布等。新增公共组件登记用途、API、状态、测试及使用示例。

## 视觉资产与验收
保留可用的现有正式品牌资产，若没有正式 Logo，只使用文字 VERIX；此前 V 形标志及标语不视为正式批准的资产。不得自行更换标志。两主题预览、键盘、对比度、基础组件测试及构建均通过后结束 Phase 03.3。
