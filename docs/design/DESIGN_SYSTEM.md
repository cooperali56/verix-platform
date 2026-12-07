# VERIX Design System V2.3

状态：Design System V2.3（Phase 04 固化，Phase 05.1.2 管理页精修）。色彩系统仍为 **Color System V2.1**。

## 1. 品牌与比例

暖沙陶灰 × 焦糖浓棕 × 电光青柠，视觉构成约 70% / 22% / 8%。比例是设计原则，不是像素配额。

- 暖沙陶灰：页面、工作区、内容容器、文字和发丝分隔。
- 焦糖浓棕：侧栏、品牌/Feature 容器、导航。
- 电光青柠：主操作、焦点、选中标记和少量品牌强调，不大面积铺底。
- 状态色独立于品牌青柠。

详细颜色与对比度见 [Color System V2.1](FRONTEND-V2-COLOR-SYSTEM.md)。

## 2. Surface 与容器

| 语义 | Dark | Light | 用途 |
|---|---|---|---|
| `surface.app` | `#1D1B18` | `#F4EEE5` | 应用底层 |
| `surface.workspace` | `#292622` | `#F7F2E9` | 主工作区 |
| `surface.content` | `#38342E` | `#FCF8F1` | Standard Surface |
| `surface.subtle` | `#312E29` | `#F0E9DE` | Subtle Surface |
| `surface.elevated` | `#454039` | `#FFFDF8` | Elevated / 浮层 |
| `surface.feature` | `#51392B` | `#805538` | Feature Surface |
| `surface.hover` | `#403B35` | `#E8DFD1` | 悬停层 |
| `border.weak` | `#5B5145` | `#D8CCBA` | 容器弱边框 |
| `border.hairline` | `border.weak` 44% 混合 | 同左 | 内部发丝分隔 |

五种公共容器：

1. **Standard**：独立背景、弱边框、12px 圆角；用于大部分数据模块。
2. **Feature**：焦糖背景、16px 圆角、`on-feature` 前景；用于品牌特色模块（如可见项目）。
3. **Subtle**：弱背景、可选弱边界、12px；用于紧凑辅助模块。
4. **Open**：透明无容器；只用于标题、说明、工具栏。
5. **Elevated**：提升背景、弱边框、16px 与浮层阴影；用于菜单、抽屉浮层等。

禁止把所有模块统一成同一张卡片，也禁止取消所有容器造成过度扁平化。

## 3. App Shell

- 12px 应用外边距、12px 间隙；焦糖侧栏独立成层，主工作区 16px 圆角。
- 侧栏展开 248px / 折叠 64px；折叠状态持久化。
- 60px 顶栏，保留与内容区的 `border.hairline` 轻量分隔线；面包屑、主题切换、账号菜单。
- 导航选中态：低对比叠加底 + 青柠文字/图标 + 左侧 3px 标记；不使用整块青柠填充。
- ≤900px 抽屉 + 遮罩；≤640px 收敛用户名和面包屑。
- 焦点环 2px 始终可见；开发工具不进入正式导航。

## 4. 排版与间距

- 欢迎标题 36px / 1.14 / -0.03em；指标 38px / tabular-nums；区域标题 20px；内容标题 16px；正文 14px；辅助 12–13px。
- 间距 4/8/12/16/24/32/40/48/64px；页面边距 32px；模块栅格间距 16px；侧栏/顶栏固定高度 248/64px、60px。
- 圆角：控件 6/8/12px，Standard/Subtle 12px，Feature/Elevated 16px。
- 动效 120ms 交互 / 180ms 进度，统一 `cubic-bezier(0.2, 0, 0, 1)`；尊重 `prefers-reduced-motion`。

## 5. 公共组件基线

当前 37 components / 4 layouts，机器清单见 [frontend-v2-components.json](frontend-v2-components.json)。详表见 [FRONTEND-V2-COMPONENTS.md](FRONTEND-V2-COMPONENTS.md)。

管理页模式：`ManagementPage` + `ModuleLayout` / `ModuleTabs` + `PageHeader` + `MetricOverview` + `DataToolbar` + `DataTable` + `Pagination`。

核心：Button、Input、PasswordInput、Checkbox、FormField、Label、Link、Alert、Toast、Skeleton、Spinner、StatusBadge、EmptyState（compact）、ErrorState、PageHeader、PageSection、Surface、Metric、MetricCard、Avatar、WorkspaceHero、Timeline/TimelineItem、DataTable、DataToolbar、SearchInput、SegmentedFilter、Pagination、RowActionMenu、Drawer、ConfirmDialog、ManagementPage、MetricOverview、RoleBadgeList、ModuleTabs、ModuleLayout、ThemeToggle、AppShell、AuthLayout。

## 6. 可访问性

- 文本 WCAG AA 4.5:1；大文本 3:1；控件/焦点 3:1。
- 语义 HTML、可见焦点、键盘可达、状态不只依赖颜色。
- 自动对比度检查覆盖 82 组组合；axe 覆盖登录、首页、Playground。

## 7. 变更规则

- 先扩展语义 Token，再写组件/页面。
- 不新增第二套主题、硬编码品牌色或重复基础组件。
- 新组件必须登记 JSON、文档、测试和 Playground（适用于开发预览能力）。
- 复杂/全局视觉变更先预览并取得人工确认。
