> **历史文档（Frontend 1.0）。** Frontend 2.0 Phase 00 已归档并删除旧 UI，本文仅作历史参考，不构成当前开发依据。当前规范见 [Frontend 2.0 执行包](../frontend-v2/README.md)。

# 05 · VERIX UI / UX 设计系统

ORBIT V3 Chromatic 是 VERIX 的默认产品设计体系。工作台体现品牌与空间感，管理页面优先保证信息密度和操作效率。正式实现以现有组件、主题和页面源码为准。[首批改造记录](../progress/p06-fe-04/first-wave.md)保留历史对照。

### 布局与导航

- 工作台使用开放式标题、非对称 Bento 和真实业务摘要。管理列表统一使用页头、筛选、结果与反馈区。编辑、配置和认证按任务使用表单布局。
- 顶部承载品牌、搜索与个人菜单；桌面全局侧栏为单一纵向导航，工作区入口置顶，平台管理与开发工具作为可折叠域，进入所属页面时自动展开，底部固定折叠与搜索。平台管理的子入口在侧栏域内按身份与权限、系统设置分组，模块内视图沿用页内 Tab 与原有深链接。窄屏通过顶栏按钮打开同一导航抽屉。
- 身份与权限提供密集列表、右侧用户详情、角色目录与详情，以及独立权限矩阵，可作为管理页面参考。前端资产中心用于检索、预览和复用已登记能力。

### 色彩与材质

| 场景 | 色彩 Token | 用途 |
|---|---|---|
| VERIX Core | `--orbit-lime` | 品牌与重点操作 |
| AI Studio | `--orbit-violet` | AI 视觉与明确标记的规划预览 |
| Test Engineering | `--orbit-cyan` | 测试场景；已接入界面也用于系统连接摘要 |
| Execution | `--orbit-orange` | 执行场景与快捷操作 |
| Quality Insights | `--orbit-pink` | 质量洞察场景 |
| Platform Management | `--orbit-titanium` | 平台管理的局部视觉强调 |

共享表单、表格和反馈继续使用现有语义 Token。场景色用于区分内容区域，授权、成功、警告和失败使用语义色及文字。轨道、点阵和局部光感优先在工作台、认证或设计资产预览中使用。真实业务状态来自现有数据接口；演示数据和规划能力须明确标记。

## 设计入口

- [公共组件目录与使用指南](COMPONENTS.md)提供源码、参数、使用示例和复用边界。
- [页面模式指南](PAGE-PATTERNS.md)提供列表、详情、新建与编辑、配置和概览模式。
- [UI/UX 开发与验收清单](UI-DELIVERY-CHECKLIST.md)说明预览、确认与验证要求。
- [UI/UX 架构决策](../adr/0009-ui-system-governance.md)记录维护范围和调研结论。

## Design Token 维护入口

运行时视觉值以 [styles.css](../../apps/frontend/src/design-system/styles.css) 为准。维护主题值时修改同一文件中的 CSS Variables，通过 `@theme inline` 映射为 Tailwind 语义工具类。表中的名称是检索入口。

| 范畴 | 样式入口 | 使用规则 |
|---|---|---|
| 颜色和表面 | `:root`、`[data-theme='dark']` 的 `background`、`foreground`、`sidebar`、`card`、`muted`、`border`、`input` | 使用 `bg-background`、`bg-card`、`text-foreground`、`text-muted-foreground` 等语义类 |
| 品牌与状态 | `brand`、`primary`、`primary-foreground`、`selected`、`ring`、`destructive`、`success`、`warning`、`info` | 品牌强调用 `brand`，正文和可读交互组合用 `primary` 与对应前景色。状态配合文字或图标 |
| 字体与字号 | `font-ui`、`font-code`、`title-size` 与外观类 `page-title`、`section-title` | Inter Variable 与 Noto Sans SC Variable 用于 UI，JetBrains Mono Variable 用于代码。一般文字用既有 Tailwind 字号等级 |
| 间距与尺寸 | `layout-gap`、`section-gap`、`card-padding`、`control-size`、`nav-row`、`page-top`、`page-gutter` | 页面优先用布局类或其变量。局部使用 Tailwind 现有间距级别，异常尺寸需说明约束 |
| 圆角、边框与阴影 | `radius`、`border`、`input`、`shadow-overlay` | 复用 `rounded-*`、`border`、`shadow-lg` 的语义映射。边框宽度沿用现有工具类 |
| 层级与布局 | `@theme static` 的 `breakpoint-workspace-*`、工作台容器类、`layer-overlay`、`layer-skip-link`、`overlay-scrim` | 复用工作台和 Dialog 的层级关系。共享遮层使用对应语义值，新增跨页面层级需评估互相遮挡 |
| 密度与交互 | `data-density`、`density-compact`、`motion-fast`、`:focus-visible`、`prefers-reduced-motion` | 测试标准、舒适、紧凑及自动密度，检查 hover、focus、disabled、selected、invalid 状态和减弱动效 |

主题、密度的切换和持久化分别由 [theme.ts](../../apps/frontend/src/design-system/theme.ts) 与 [density.ts](../../apps/frontend/src/design-system/density.ts) 管理，字体载入见 [fonts.ts](../../apps/frontend/src/design-system/fonts.ts)。布局媒体查询读取既有 CSS 断点。全局 Token、主题、布局和导航调整提交预览并取得人工确认。功能改动优先复用语义类。组件与业务文件避免另行定义品牌色或主题映射。

## 视觉与交互

- 实际组合按 WCAG 2.2 AA 目标验证。普通文本对比度至少 4.5:1，大文本及适用非文本控件至少 3:1。注意占位、边框、焦点与错误的可识别性。
- 沿用 Lucide 图标和既有控件尺寸。纯图标操作提供本地化名称，装饰图标设置 `aria-hidden`。
- 交互保持可见焦点、合理 Tab 顺序与弹窗焦点恢复。错误和操作结果用可识别的文字反馈。
- 使用既有容器、布局断点和密度设置。窄窗可折叠侧栏，表格允许在命名区域内部滚动，常用操作保持可达。
- 应用预览沿用组件展示页。孤立状态使用既有 Storybook，关键页面由 Playwright 对比正式基线。

管理页面内 Tab 复用现有按钮、链接和布局 Token，保持窄屏下的可达性和清晰的当前项。验证按键访问、实际 URL、刷新和有权限时的历史深链接。 [导航规范](../standards/15-NAVIGATION-AND-PROJECT-CONTEXT.md#平台分组与页面内-tab)
