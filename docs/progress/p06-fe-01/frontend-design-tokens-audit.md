# 前端设计语言与 Token 盘点

调查基线为 `dev` 的 `fd6c543`，日期 2026-12-02。本文件中的“已实现”指源码存在并被 VERIX 页面或共享组件使用，“建议”仅用于后续审议。运行时事实以 `apps/frontend/src/design-system/styles.css` 为准，设计意图见 `docs/design/05-UI-DESIGN-SYSTEM.md`。

## 颜色与主题

| Token 组 | 浅色值 | 深色值 | 用途与依据 |
|---|---|---|---|
| `background` / `foreground` | `#faf9f6` / `#171717` | `#101010` / `#eeeeec` | 页面底色与正文，`styles.css:8-9,44-45` |
| `sidebar` / `card` / `muted` | `#f0eee9` / `#ffffff` / `#efede8` | `#171717` / `#1c1c1c` / `#292929` | 导航、卡片、次级面，`styles.css:10-15,46-48` |
| `muted-foreground` / `border` / `input` | `#6a675f` / `#e1ded8` / `#847e74` | `#a0a09d` / `#303030` / `#73736d` | 次要文字、边框、输入边界，`styles.css:16-18,49-51` |
| `brand` / `primary` / `primary-foreground` | `#d35400` / `#a44000` / `#ffffff` | `#d4f542` / `#d4f542` / `#101010` | 标识、主要操作及其文字，`styles.css:19-21,52-54` |
| `selected` / `ring` | `#f5e4d7` / `#a44000` | `#292e1c` / `#d4f542` | 选中态与焦点，`styles.css:26-27,55-56` |
| `destructive` / `success` / `warning` / `info` | `#a92f35` / `#276448` / `#825100` / `#305fad` | `#f08080` / `#72c99b` / `#f2c46d` / `#8ab4f8` | 语义状态，`styles.css:28-31,57-60` |

`card-foreground`、`popover`、`secondary`、`accent` 等是上述基础值的别名。`@theme inline` 在 `styles.css:64-97` 将 CSS Variables 映射为 Tailwind 语义工具类。主题由 `design-system/theme.ts:5-63` 的 Zustand 偏好决定，支持 `light`、`dark`、`system`；`main.tsx` 挂载主题。品牌在双主题中使用不同色相，是现有已验收风格，本批不重定义。

## 排版、间距与容器

| 项目 | 当前实现 | 依据 |
|---|---|---|
| 字体 | UI 为 Inter Variable、Noto Sans SC Variable、系统字体回退；代码为 JetBrains Mono Variable。字体包由 `fonts.ts` 导入 | `styles.css:38-39,64-66,105-121`，`design-system/fonts.ts:1-3` |
| 标题 | 页面标题 `--title-size` 随容器宽度与密度变化，行高 `1.16`、字重 `730`；中文取消负字距；小节标题为 `clamp(1.0625rem, 2.4cqi, 1.25rem)`、字重 `650` | `styles.css:159,170,366-375,408-410` |
| 正文 | 描述 `clamp(0.9375rem, 2cqi, 1.125rem)`、行高 `1.55`、最大宽 `44rem`；常规字号多使用 Tailwind `text-sm` 等 | `styles.css:377-382` 与各 feature JSX |
| 间距 | `--layout-gap`、`--section-gap`、`--card-padding`、`--page-top`、`--page-gutter`，按标准、紧凑、舒适密度变化 | `styles.css:148-191`，`design-system/density.ts:4-44` |
| 圆角、边框、阴影 | `--radius:0.5rem` 映射四级圆角；共用边框颜色；`--shadow-overlay` 提供浮层阴影 | `styles.css:17,32-34,91-96,99-104` |
| 页面容器 | `.page` 默认设置内边距、`max-width:72rem`、`margin-inline:auto`；页内 Tab 同样限制 72rem。角色页在同一元素上以 `.role-page` 将上限覆盖为 90rem，仍居中 | `styles.css:359-364,642-650`，`features/roles/index.tsx:142`，`features/workbench/platform-page-tabs.tsx:88` |
| 图标 | 运行依赖 `lucide-react`，各 feature 直接导入图标；装饰图标多数使用 `aria-hidden`，图标按钮由调用方提供本地化名称 | `apps/frontend/package.json`，`features/workbench/shell.tsx:1-29,133-160` |

`--radius-xl` 当前与 `--radius-lg` 指向同一基础半径，是语义别名而非额外尺寸。页面级样式还含 `.settings-grid`、`.configuration-layout`、`.role-columns` 等专用网格。`styles.css:142-145` 声明工作台 42/60/75rem 断点，`styles.css:417,437,739,756` 使用主内容容器查询，角色矩阵在自身 44rem 容器下调整布局。密度自动模式依据窗口小于 90rem 宽或 52rem 高启用紧凑值，见 `styles.css:174-190`。

## 层级、动效与可访问性

`--layer-overlay:50` 与 `--layer-skip-link:60` 在 `styles.css:35-36` 声明。Dialog 和 DropdownMenu 使用 overlay 层，跳转主内容链接在其上，见 `components/ui/dialog.tsx:41,64`、`dropdown-menu.tsx:44,232`、`styles.css:133-140`。负层级只出现在登录装饰背景 `styles.css:551`。

显式动效时长 Token 只有 `--motion-fast:140ms`，用于 `.tool-row` 背景过渡 `styles.css:37,459-466`。Dialog 内另有 `duration-200` 字面值 `components/ui/dialog.tsx:64`。`tw-animate-css` 负责浮层淡入、缩放和菜单滑入；Loader 使用 `animate-spin`，Skeleton 使用 `animate-pulse`，任务进度为原生 `<progress>`。全局 `prefers-reduced-motion: reduce` 将动画与过渡缩至 `0.01ms`，见 `styles.css:123-129`。未发现统一 easing Token 或页面切换动效。

`:focus-visible` 使用两像素 `ring` 轮廓 `styles.css:112-115`。组件实践、axe、键盘和双主题检查由 `docs/design/UI-DELIVERY-CHECKLIST.md` 与 Playwright 覆盖。现有自动视觉基线仅有设置页四张，不能由其推断所有页面已完成视觉验收。

## 问题与建议

| 性质 | 发现 | 后续处理建议 |
|---|---|---|
| 已确认 | 全局 `.page` 的 72rem 居中上限被列表、监控、配置、展示页共同使用，平台页内 Tab 也重复固定该值；用户已反馈宽屏感受不适 | 按阅读、表单、数据密集页面制定宽度策略，先做视觉候选和人工验收；详见 `frontend-consistency-audit.md` |
| 已确认 | Dialog 的 `duration-200` 未引用 `--motion-fast`，按钮、切换控件使用各自 Tailwind 过渡规则 | 在 Motion 分类记录实际值与适用场景，再决定是否需要少量语义时长和 easing Token |
| 已确认 | `--radius-xl` 与 `--radius-lg` 同值，且大量局部布局使用 Tailwind 任意值和专用 CSS；并非所有尺寸都集中为 Token | 记录已有重复或失配的具体场景后再收敛，避免为了 Token 数量而抽象 |
| 待验证 | 代码检查限制常见 TSX 硬编码颜色，间接样式、动态值与真实对比度仍需人工复核 | 在资产门户中标记 Token 来源、使用者及覆盖限制 |

本次仅进行静态审计，未调整主题、Token、全局 CSS 或视觉基线。
