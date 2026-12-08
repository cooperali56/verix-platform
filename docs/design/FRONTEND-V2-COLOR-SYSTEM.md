# VERIX Color System V2.3 · Deep Black

状态：2026-12-08 Deep Black 全局深色深化已实施，待人工视觉验收。运行时唯一来源为 `apps/frontend/src/design-system/styles/tokens.css`。浅色主题保持不变。

## 1. 构成原则

保留暖沙陶灰 × 焦糖浓棕 × 电光青柠的品牌识别，引入冰川科技蓝、薄荷绿、琥珀与智能紫形成克制的冷暖对比。目标视觉面积约为：

- 50% Deep Black `#10110F`：应用外框与页面画布。
- 25% 深灰绿 Surface `#151613`–`#30332C`：工作区、卡片、表头、控件和浮层。
- 15% 焦糖浓棕 `#35271F` 区间：侧栏、品牌区和少量 Feature 容器。
- 8% 电光青柠 `#CFF65C`：主操作、当前选中、焦点与关键数据。
- 6% 冰川科技蓝 `#69B9E8`：信息、链接、辅助详情与部分分类。

比例是整体视觉指导，不要求每个页面机械执行。禁止把系统改成传统蓝白后台，也禁止所有组件都变成彩色组件。

## 2. 五级 Surface

### 深色

| Surface | 值 | 用途 |
|---|---|---|
| Surface 0 | `#10110F` | 应用最外层与页面画布 |
| Surface 1 | `#151613` | 主工作区 |
| Surface 2 | `#1D1F1B` | 卡片、内容区 |
| Surface 3 | `#262823` | 表头、控件、工具栏 |
| Surface 4 | `#30332C` | 菜单、抽屉、弹窗 |

页面背景使用 Deep Black `#10110F`；侧栏/品牌区使用 `#35271F` 焦糖棕。表头使用 Surface 3，数据区使用 Surface 2，浮层使用 Surface 4。深浅主题分别使用各自 Token，不互相复用。

边框：subtle `#2B2E27`、default `#34382F`、strong `#454A3F`；表单控件边框为 `#6E7566`，保证控件边界对画布/内容面达到 3:1。文字：primary `#F0F1EB`、secondary `#B5BAAF`、muted `#92988C`。

### 浅色

| Surface | 值 | 用途 |
|---|---|---|
| Surface 0 | `#EFE7DB` | 应用最外层 |
| Surface 1 | `#F7F1E7` | 主工作区 |
| Surface 2 | `#FFFDF8` | 卡片、内容区 |
| Surface 3 | `#F0E7D9` | 表头、控件、工具栏 |
| Surface 4 | `#FFFFFF` | 菜单、抽屉、弹窗 |

浅色主题使用独立的值，不直接复用深色背景。

## 3. 语义色族

每个色族均暴露以下完整 Token：

`default`、`foreground`、`surface`、`border`、`hover`、`active`、`emphasis`、`muted`。

| 色族 | 深色默认/强调 | 浅色默认/强调 | 主要用途 |
|---|---|---|---|
| Action | `#CFF65C` | `#CFF65C` / `#526B16` | 主按钮、选中、焦点、关键数据 |
| Information | `#69B9E8` | `#1E5F82` | 链接、普通详情操作、信息标签 |
| Success | `#4ED6A5` | `#1E6B4C` | 成功、启用、健康 |
| Warning | `#F2B66D` | `#7A4B0F` | 警告、受保护权限、需关注 |
| Danger | `#F17883` | `#9C3040` | 失败、风险、危险操作 |
| Intelligence | `#B69DF5` | `#5D4093` | 智能能力、内置/分类辅助色 |

深色 Danger/Intelligence 的文字强调使用 `#F59AA3` / `#C8B6F8`，以在低饱和表面上保持 WCAG AA；默认色仍保留品牌指定值用于填充和图标。

`surface` 使用色族与 Surface 2 的低比例混合；`border` 使用中低比例混合，避免大面积高饱和色块。

## 4. 兼容语义别名

既有组件继续使用 V2.1 语义变量，值已映射到新色族：

- `accent.*` → `action.*`
- `link` → `information.default`
- `status.success` → `success`
- `status.failure` → `danger.emphasis`
- `status.warning` → `warning`
- `status.info/running` → `information`
- `status.intelligence` → `intelligence.emphasis`
- `status.neutral` → `text.secondary`

这样业务页面不需要硬编码颜色，也不需要为新旧 Token 维护两套样式。

## 5. 统计卡片

`MetricCard` 支持 `default / primary / information / success / warning / danger / intelligence`：

- 低饱和度语义 surface 背景；
- 同色系边框；
- 图标容器使用语义默认色与浅色底；
- 数字使用文字安全的 emphasis 色；
- Default 使用 Standard Surface 与主文字色。

页面映射：

- 用户管理：筛选结果 Primary；本页启用 Success；本页停用 Warning。
- 角色管理：角色总数 Primary；启用角色 Success；内置角色 Intelligence。
- 权限管理：权限点总数 Primary；业务模块 Information；受保护权限 Warning。

不再允许所有统计卡片使用同一背景和同一数字颜色。

## 6. 文字与对比度

- 深色主要文字 `#F0F1EB`，次要文字 `#B5BAAF`，辅助 `#92988C`。
- 浅色主要文字 `#2C2620`，次要文字 `#5F5346`。
- 正常字号目标 WCAG AA 4.5:1；控件/焦点 3:1。
- `make check` 自动检查 112 组 Token 对比度；axe 覆盖登录、首页、用户、角色、权限。axe 不替代人工视觉验收。

## 7. 视觉约束

- 通用业务页面不使用装饰性渐变、霓虹、玻璃拟态或过度阴影；ORBIT 登录页的品牌叙事面是唯一受控例外（低对比暖灰/焦糖渐变 + 工程网格），不得复制到业务页面。
- 不使用大面积高饱和蓝紫；Information/Intelligence 只用于信息、分类和智能能力。
- 青柠只用于主操作、当前选中和关键数据，不作为页面大面积底色。
- 侧栏保留 `#35271F` 焦糖棕品牌区，但页面主体以 Deep Black 与深灰绿 Surface 为主；禁止部分页面仍使用旧灰色底。
- 所有组件必须使用语义 Token，禁止散落十六进制颜色。
- 新颜色或新状态必须先扩展 Token 与对比度检查，再进入业务页面。

## 8. ORBIT 登录与首页语义层

登录页只扩展语义别名，不修改既有全局色值：

| Token | 用途 |
|---|---|
| `auth-panel` | 身份验证面板；深色略高于画布、浅色为暖白 |
| `auth-hero-base` / `auth-hero-tint` | 品牌叙事面基底与焦糖光晕 |
| `auth-hero-ink` / `auth-hero-muted` | 叙事面主文字与辅助文字（两种主题都保持深色面） |
| `auth-hero-line` / `auth-hero-grid` | 轨道、连线与工程网格 |
| `auth-node-surface` | 概念阶段节点背景 |

认证 Token 只服务认证叙事与对比度检查，不作为通用页面背景色。叙事面的深色在浅色主题中保留，形成编辑式双区对比；表单区、控件和错误状态仍使用全局语义色。新增的 12 组认证对比度与首页 Feature 指标对比度检查全部达到 WCAG AA。

首页另设深色数据焦点区（两种主题均保持深色）：

| Token | 用途 |
|---|---|
| `home-hero-start` / `home-hero-base` | 深绿焦点区渐变起止 |
| `home-hero-tint` | 右上焦糖光晕 |
| `home-hero-ink` / `home-hero-muted` | 焦点区主/次文字 |
| `home-hero-line` / `home-hero-grid` | 图表网格、分隔线与材质 |

首页新增 `home hero ink/muted/accent` 6 组对比度检查，全部达到 WCAG AA；该深色区只用于首页任务活动模块，不推广到数据管理页。


## 9. Deep Black 全局深化（2026-12-08）

- 目标：解决深色背景偏灰、层次不足，保持 ORBIT 暖棕品牌侧栏、青柠主操作和原有功能色。
- 深色 Surface 0–4 统一为 `#10110F`、`#151613`、`#1D1F1B`、`#262823`、`#30332C`；页面、卡片、表头、浮层仍保持逐级明度差。
- 侧栏 `#35271F`，边框 subtle/default/strong 为 `#2B2E27`/`#34382F`/`#454A3F`；表单控件边框提升到 `#6E7566` 以满足 3:1 边界识别。
- 文字 primary/secondary/muted 为 `#F0F1EB`/`#B5BAAF`/`#92988C`；正常字号目标 WCAG AA 4.5:1。
- 不修改浅色主题；不改布局、排版、组件、动效、认证、权限和业务逻辑。
- 认证叙事面、首页任务焦点区、侧栏保留深色品牌层，但基底同步加深；语义色 surface/border/hover 仍由功能色与 Surface 2 混合。
- 验证：112 组 Token 对比度、43 张深浅视觉基线、全量 axe/键盘/响应式回归；33 张深色页面前后截图平均亮度下降约 15–18 cd/m²，深色像素占比提升至 73%–93%。
