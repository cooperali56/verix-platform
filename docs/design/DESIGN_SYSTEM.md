# VERIX Design System V2.3

状态：Design System V2.3（Phase 04 固化，Phase 06 角色/权限；Phase 02.1 Visual Enhancement 更新）。色彩系统为 **Color System V2.2**。

## 1. 品牌与比例

Deep Black × 深灰绿 Surface × 焦糖浓棕 × 电光青柠 × 冰川科技蓝，视觉构成约 50% / 25% / 15% / 8% / 6%。比例是设计原则，不是像素配额。深色 Surface 0–4 为 `#10110F`/`#151613`/`#1D1F1B`/`#262823`/`#30332C`，浅色主题不变。

- 深岩/矿物暖灰：页面、工作区、卡片、表头和文字基底。
- 焦糖浓棕：侧栏、品牌区和少量 Feature 容器。
- 电光青柠：主操作、当前选中、焦点和关键数据，不大面积铺底。
- 冰川科技蓝：链接、信息、普通详情操作和部分模块分类。
- 薄荷绿/琥珀/危险粉/智能紫：Success、Warning、Danger、Intelligence，不替代品牌青柠。
- 语义色族完整提供 `default/foreground/surface/border/hover/active/emphasis/muted` Token。

详细颜色与对比度见 [Color System V2.3 · Deep Black](FRONTEND-V2-COLOR-SYSTEM.md)。

## 2. Surface 与容器

| 语义 | Dark | Light | 用途 |
|---|---|---|---|
| `surface.0` | `#10110F` | `#EFE7DB` | 应用最外层 |
| `surface.1` | `#151613` | `#F7F1E7` | 主工作区 |
| `surface.2` | `#1D1F1B` | `#FFFDF8` | 卡片/数据区 |
| `surface.3` | `#262823` | `#F0E7D9` | 表头/控件/工具栏 |
| `surface.4` | `#30332C` | `#FFFFFF` | 菜单/抽屉/弹窗 |
| `surface.feature` | `#3A2A20` | `#7A4F35` | Feature Surface |
| `surface.hover` | `#262823` | `#EDE3D5` | 悬停层 |
| `border.subtle` | `#2B2E27` | `#D7C9B6` | 最弱分隔 |
| `border.weak` | `#34382F` | `#DED2C2` | 容器弱边框 |
| `border.strong` | `#454A3F` | `#8C7D6D` | 强边界 |
| `border.control` | `#6E7566` | `#8C7D6D` | 表单控件边界（3:1） |
| `border.hairline` | `border.subtle` 68% 混合 | 同左 | 内部发丝分隔 |

五种公共容器：

1. **Standard**：独立背景、弱边框、12px 圆角；用于大部分数据模块。
2. **Feature**：焦糖背景、16px 圆角、`on-feature` 前景；用于品牌特色模块（如可见项目）。
3. **Subtle**：弱背景、可选弱边界、12px；用于紧凑辅助模块。
4. **Open**：透明无容器；只用于标题、说明、工具栏。
5. **Elevated**：提升背景、弱边框、16px 与浮层阴影；用于菜单、抽屉浮层等。

禁止把所有模块统一成同一张卡片，也禁止取消所有容器造成过度扁平化。

## 3. App Shell

- 12px 应用外边距、12px 间隙；焦糖侧栏独立成层，主工作区 16px 圆角。
- 侧栏展开 216px / 折叠 68px；折叠状态持久化。
- 60px 顶栏，保留与内容区的 `border.hairline` 轻量分隔线；面包屑、主题切换、账号菜单。
- 导航选中态：低对比叠加底 + 青柠文字/图标 + 左侧 3px 标记；不使用整块青柠填充。
- ≤900px 抽屉 + 遮罩；≤640px 收敛用户名和面包屑。
- 焦点环 2px 始终可见；开发工具不进入正式导航。

## 4. 排版与间距

- 欢迎标题 36px / 1.14 / -0.03em；指标 38px / tabular-nums；区域标题 20px；内容标题 16px；正文 14px；辅助 12–13px。
- 间距 4/8/12/16/24/32/40/48/64px；页面边距 32px；模块栅格间距 16px；侧栏/顶栏固定高度 216/68px、60px。
- 圆角：控件 6/8/12px，Standard/Subtle 12px，Feature/Elevated 16px。
- 动效 120ms 交互 / 180ms 进度，统一 `cubic-bezier(0.2, 0, 0, 1)`；尊重 `prefers-reduced-motion`。

## 5. 公共组件基线

当前 41 components / 5 layouts，机器清单见 [frontend-v2-components.json](frontend-v2-components.json)。其中 ModuleTabs/ModuleLayout 仅测试使用，PageHeader/WorkspaceHero/Timeline/FilterGroup/ManagementPage/MetricOverview 当前无生产页面使用；该差异由 Phase 07.0 盘点记录，待 07.3/07.4 决策，不在 07.0.1 删除。详表见 [FRONTEND-V2-COMPONENTS.md](FRONTEND-V2-COMPONENTS.md)。

设置页模式：个人设置从账号菜单进入并使用左侧局部分类；系统设置使用全局「系统设置」分组内的平台设置入口与左侧分类，不创建全局多级树。

管理页模式（历史登记）：`ManagementPage` + `ModuleLayout` / `ModuleTabs` + `MetricCard` / `MetricOverview` + `DataToolbar` + `DataTable` + `Pagination`；当前用户与权限实际由 `AccessWorkspacePage` 组合页面级摘要/表格/Inspector，上述 Module/Management 组件未生产使用。统计卡支持 `default / primary / information / success / warning / danger / intelligence`。

核心：Button、Input、PasswordInput、Checkbox、FormField、Label、Link、Alert、Toast、Skeleton、Spinner、StatusBadge、EmptyState（compact）、ErrorState、PageHeader、PageSection、Surface、Metric、MetricCard、Avatar、WorkspaceHero、Timeline/TimelineItem、DataTable、DataToolbar、SearchInput、SegmentedFilter、Pagination、RowActionMenu、Drawer、ConfirmDialog、ManagementPage、MetricOverview、RoleBadgeList、ModuleTabs、ModuleLayout、ThemeToggle、ThemeProvider（dark/light/system + preview）、AppShell、AuthLayout。

## 6. 可访问性

- 文本 WCAG AA 4.5:1；大文本 3:1；控件/焦点 3:1。
- 语义 HTML、可见焦点、键盘可达、状态不只依赖颜色。
- 自动对比度检查覆盖 86 组组合；axe 覆盖登录、首页、Playground、用户、角色、权限。

## 7. 变更规则

- 先扩展语义 Token，再写组件/页面。
- 不新增第二套主题、硬编码品牌色或重复基础组件。
- 新组件必须登记 JSON、文档、测试和 Playground（适用于开发预览能力）。
- 复杂/全局视觉变更先预览并取得人工确认。
