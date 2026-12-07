# VERIX Color System V2.1

状态：Phase 03.3 已实现，待人工视觉验收。运行时唯一来源为 `apps/frontend/src/design-system/styles/tokens.css`。

## 构成原则

暖沙陶灰 × 焦糖浓棕 × 电光青柠，视觉构成约 70% / 22% / 8%。比例是设计原则，不是像素配额：

- 暖沙陶灰承担页面、容器、边框和文字基底。
- 焦糖浓棕用于导航/品牌区域，使用独立高对比文字 Token。
- 电光青柠只用于主操作、链接、焦点和少量品牌强调，不作为大面积背景。
- 状态色独立于品牌青柠，避免“青柠 = 成功”的误读。

废弃原鼠尾草绿单色系及石墨暖铜候选方案。

## 语义色

### 深色

| Token | 值 | 用途 |
|---|---|---|
| `bg.canvas` | `#292622` | 页面背景 |
| `bg.surface` | `#38342E` | 标准内容容器 |
| `bg.sidebar` | `#432E23` | 导航/品牌区域 |
| `bg.hover` | `#403B35` | 悬停背景 |
| `surface.app` | `#1D1B18` | 应用底层 |
| `surface.workspace` | `#292622` | 主工作区 |
| `surface.content` | `#38342E` | 标准内容容器 |
| `surface.subtle` | `#312E29` | 弱内容容器 |
| `surface.elevated` | `#454039` | 提升容器/浮层 |
| `surface.feature` | `#51392B` | 品牌特色容器 |
| `surface.hover` | `#403B35` | 悬停层 |
| `border.subtle` | `#554D43` | 分割线 |
| `border.weak` | `#5B5145` | 容器弱边框 |
| `border.hairline` | 44% 混合 | 内部发丝分隔 |
| `border.control` | `#8C7D6D` | 控件边界 |
| `text.primary` | `#F1EBE2` | 主要文字 |
| `text.secondary` | `#C2B5A5` | 次要文字 |
| `accent.default` | `#D0F65A` | 主操作色 |
| `accent.hover` | `#DDFB83` | 操作悬停 |
| `accent.active` | `#B7DE3F` | 操作按下 |
| `accent.border` | `#D0F65A` | 主操作边界 |
| `accent.foreground` | `#22271A` | 主按钮文字 |
| `accent.auxiliary` | `#C9A181` | 品牌辅助色 |
| `link` | `#D0F65A` | 链接 |
| `link.hover` | `#DDFB83` | 链接悬停 |
| `focus.ring` | `#D0F65A` | 焦点环 |
| `on-brand` | `#F1EBE2` | 焦糖品牌区主要文字 |
| `on-brand-muted` | `#C2B5A5` | 焦糖品牌区辅助文字 |
| `on-feature` | `#F1EBE2` | 特色容器主要文字 |
| `on-feature-muted` | `#C2B5A5` | 特色容器辅助文字 |

### 浅色

| Token | 值 | 用途 |
|---|---|---|
| `bg.canvas` | `#F7F2E9` | 页面背景 |
| `bg.surface` | `#FCF8F1` | 标准内容容器 |
| `bg.sidebar` | `#805538` | 导航/品牌区域 |
| `bg.hover` | `#E8DFD1` | 悬停背景 |
| `surface.app` | `#F4EEE5` | 应用底层 |
| `surface.workspace` | `#F7F2E9` | 主工作区 |
| `surface.content` | `#FCF8F1` | 标准内容容器 |
| `surface.subtle` | `#F0E9DE` | 弱内容容器 |
| `surface.elevated` | `#FFFDF8` | 提升容器/浮层 |
| `surface.feature` | `#805538` | 品牌特色容器 |
| `surface.hover` | `#E8DFD1` | 悬停层 |
| `border.subtle` | `#D0C3B2` | 分割线 |
| `border.weak` | `#D8CCBA` | 容器弱边框 |
| `border.hairline` | 44% 混合 | 内部发丝分隔 |
| `border.control` | `#8C7D6D` | 控件边界 |
| `text.primary` | `#332B24` | 主要文字 |
| `text.secondary` | `#685A4B` | 次要文字 |
| `accent.default` | `#D0F65A` | 主操作色 |
| `accent.hover` | `#B7DE3F` | 操作悬停 |
| `accent.active` | `#99BE2C` | 操作按下 |
| `accent.border` | `#526B16` | 浅色青柠按钮深色边界 |
| `accent.foreground` | `#22271A` | 主按钮文字 |
| `accent.auxiliary` | `#805538` | 品牌辅助色 |
| `link` | `#526B16` | 链接 |
| `link.hover` | `#3F5410` | 链接悬停 |
| `focus.ring` | `#526B16` | 焦点环 |
| `on-brand` | `#FFF8EF` | 焦糖品牌区主要文字 |
| `on-brand-muted` | `#F3E4D3` | 焦糖品牌区辅助文字 |
| `on-feature` | `#FFF8EF` | 特色容器主要文字 |
| `on-feature-muted` | `#F3E4D3` | 特色容器辅助文字 |

### Surface 层级与容器体系

| 语义 | Dark | Light | 用途 |
|---|---|---|---|
| `surface.app` | `#1D1B18` | `#F4EEE5` | 应用底层 |
| `surface.workspace` | `#292622` | `#F7F2E9` | 主工作区 |
| `surface.content` | `#38342E` | `#FCF8F1` | Standard Surface |
| `surface.subtle` | `#312E29` | `#F0E9DE` | Subtle Surface |
| `surface.elevated` | `#454039` | `#FFFDF8` | Elevated Surface / 浮层 |
| `surface.feature` | `#51392B` | `#805538` | Feature Surface |
| `surface.hover` | `#403B35` | `#E8DFD1` | 悬停层 |

公共容器五种变体：

1. **Standard Surface**：独立背景、弱边框、12px 圆角。
2. **Feature Surface**：焦糖品牌背景、16px 圆角、独立前景文字。
3. **Subtle Surface**：独立弱背景、可选弱边界、12px 圆角。
4. **Open Section**：透明无边框，仅用于标题、说明和工具栏。
5. **Elevated Surface**：提升背景、弱边框、16px 圆角与浮层阴影。

层级按“应用 < 工作区 < Subtle < Standard < Elevated”递进；Feature 是横向品牌分支，不参与普通层级排序。禁止所有模块统一成同一种卡片，也禁止把容器全部取消。

## 状态语义色（独立于品牌青柠）

| 语义 | Dark | Light |
|---|---|---|
| success | `#9ACB8D` | `#35602E` |
| failure | `#ECA99C` | `#92372E` |
| warning | `#E3B56A` | `#6E4610` |
| info | `#A6C4DA` | `#2F5570` |
| running | `#8FB8C8` | `#2F5F6A` |
| neutral | `#C2B5A5` | `#5E5043` |

状态背景为对应状态色 12% 混合，边框为 38% 混合；状态文字与 12% 状态背景在页面/内容面上均 ≥ 4.5:1。

## 组件映射

- **Button primary**：`accent.default` 背景 + `accent.foreground` 文字 + `accent.border` 边界；悬停/按下切换对应 Token。浅色主题保留深色边界。
- **Input/Checkbox**：`bg.canvas` 输入底、`border.control` 边界、`focus.ring` 焦点；错误使用 `status.failure`。
- **Link**：`link` / `link.hover`，不直接复用青柠按钮 Token。
- **Alert/Toast/StatusBadge**：成功、失败、警告、信息、运行、中性分别使用独立状态 Token；状态同时有文字/图标，不依赖色相。
- **导航/品牌区域**：`bg.sidebar` + `on-brand` / `on-brand-muted`；选中态使用 10% 深色叠加层、`accent.default` 文字/图标和左侧 3px 标记，不使用整块青柠填充。
- **图表/表格/弹窗**（后续阶段）：必须从同一语义 Token 派生；新增颜色先登记 Token。

## 对比度

`pnpm --filter @verix/frontend contrast:check` 校验 82 组组合，当前 0 失败。关键结果：

| 组合 | 比例 |
|---|---|
| 深色正文 / 页面背景 | 12.71:1 |
| 深色次要文字 / 页面背景 | 7.49:1 |
| 浅色正文 / 页面背景 | 12.46:1 |
| 浅色次要文字 / 页面背景 | 5.97:1 |
| 主按钮文字 / 青柠（深/浅） | 12.39:1 |
| 浅色青柠悬停 / 按下 | 9.86:1 / 7.11:1 |
| 浅色链接 / 页面背景 | 5.42:1 |
| 深色焦糖品牌文字 / 品牌区 | 10.72:1 |
| 浅色焦糖品牌文字 / 品牌区 | 6.09:1 |
| 电光青柠品牌主标题 / 焦糖品牌区 | 5.20:1 |
| 深色正文 / 工作区 | 12.71:1 |
| 浅色正文 / 工作区 | 12.46:1 |
| 深色正文 / 标准容器 | 10.43:1 |
| 浅色正文 / 标准容器 | 13.12:1 |
| 特色容器文字 / 焦糖 | 9.00:1 / 6.09:1 |
| 深色导航选中青柠 / 选中层 | 10.52:1 |
| 浅色导航选中青柠 / 选中层 | 5.70:1 |
| 浅色控件边界 / 内容面 | 3.05:1（非文本 ≥3） |

完整逐项结果见 [Color System 对比度报告](../progress/fe2-02.5-contrast.md)（Phase 03.1 增补 Surface 与导航选中组合）。自动检查覆盖可计算文本/边界对比度，不等同于完整 WCAG 认证；键盘、焦点、axe 与人工视觉仍需验收。

## 旧色清理

`pnpm --filter @verix/frontend colors:check` 扫描 `apps/frontend/src` 与 `index.html` 中的旧鼠尾草/石墨/暖铜色值和术语，当前 0 命中。

历史 `docs/progress/fe2-00`、`fe2-01`、`fe2-02` 记录保留旧主题作为历史证据，不参与运行时扫描，也不得作为新页面依据。

## 迁移与扩展

- 新增颜色先加入 `tokens.css` 的深/浅主题块，再在组件中使用；业务页面禁止硬编码十六进制色值。
- 状态色保持独立；不要把品牌青柠用于成功/警告等状态语义。
- 修改 Token 后运行 `pnpm check`、`pnpm test`、`make visual`，并重新生成受影响的视觉基线。
- 对比度或旧色扫描失败时先修复 Token/组件，不要跳过检查或更新基线掩盖差异。