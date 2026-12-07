# VERIX Color System V2.2

状态：Phase 02.1 Visual Enhancement 已实现，待人工视觉验收。运行时唯一来源为 `apps/frontend/src/design-system/styles/tokens.css`。

## 1. 构成原则

保留暖沙陶灰 × 焦糖浓棕 × 电光青柠的品牌识别，引入冰川科技蓝、薄荷绿、琥珀与智能紫形成克制的冷暖对比。目标视觉面积约为：

- 45% 深岩暖灰 `#242320`：页面与主工作区。
- 25% 矿物陶灰 `#393630` 区间：卡片、表头与控件。
- 16% 焦糖浓棕 `#65412D` 区间：侧栏、品牌区和少量 Feature 容器。
- 8% 电光青柠 `#CFF65C`：主操作、当前选中、焦点与关键数据。
- 6% 冰川科技蓝 `#69B9E8`：信息、链接、辅助详情与部分分类。

比例是整体视觉指导，不要求每个页面机械执行。禁止把系统改成传统蓝白后台，也禁止所有组件都变成彩色组件。

## 2. 五级 Surface

### 深色

| Surface | 值 | 用途 |
|---|---|---|
| Surface 0 | `#1E1E1B` | 应用最外层 |
| Surface 1 | `#272622` | 主工作区 |
| Surface 2 | `#35332E` | 卡片、内容区 |
| Surface 3 | `#434039` | 表头、控件、工具栏 |
| Surface 4 | `#514C42` | 菜单、抽屉、弹窗 |

页面背景使用 `#242320` 深岩暖灰；侧栏/品牌区使用焦糖棕。表头使用 Surface 3，数据区使用 Surface 2，浮层使用 Surface 4。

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

- 深色主要文字 `#F5F0E8`，次要文字 `#CEC4B7`。
- 浅色主要文字 `#2C2620`，次要文字 `#5F5346`。
- 正常字号目标 WCAG AA 4.5:1；控件/焦点 3:1。
- `make check` 自动检查 86 组 Token 对比度；axe 覆盖登录、首页、用户、角色、权限。axe 不替代人工视觉验收。

## 7. 视觉约束

- 不使用渐变、霓虹、玻璃拟态或过度阴影。
- 不使用大面积高饱和蓝紫；Information/Intelligence 只用于信息、分类和智能能力。
- 青柠只用于主操作、当前选中和关键数据，不作为页面大面积底色。
- 侧栏保留焦糖棕品牌区，但页面主体以深岩暖灰、矿物陶灰和冷色信息层为主，降低单一暖棕色占比。
- 所有组件必须使用语义 Token，禁止散落十六进制颜色。
- 新颜色或新状态必须先扩展 Token 与对比度检查，再进入业务页面。
