# 前端视觉、布局与交互一致性审计

调查基线为 `dev` 的 `fd6c543`。本文件把源码事实、体验反馈和建议分开记录。问题严重度是后续规划优先级，不代表已发生生产故障。

## 主页面居中与宽度

用户反馈右侧多数主页面整体居中、视觉上不舒服。源码在 `apps/frontend/src/design-system/styles.css:359-364` 对 `.page` 默认设置 `max-width:72rem` 和 `margin-inline:auto`。当前工作台主区可随 Copilot 分栏变化，`features/workbench/shell.tsx:283-307` 的 Panel 在 Copilot 打开时为右侧预留空间，关闭时主区更宽。`features/workbench/platform-page-tabs.tsx:88` 又给身份与权限、系统运维的 Tab 外层设置相同的 72rem 居中容器。角色页在同一元素上使用 `.page.role-page`，`styles.css:642-649` 后定义的 90rem 上限覆盖 72rem，仍保留自动左右边距。宽屏时角色页与 72rem 的平台 Tab 可能出现左边缘错位。

按标准密度、侧栏展开、Copilot 关闭且 CSS 根字号为 16px 静态推算，1920px 窗口中侧栏约 232px、主区约 1688px，72rem 页面外侧约各留 268px；2560px 时外侧约各留 588px。这是根据 CSS 计算的量级，未作为实机测量结果。

| 场景 | 已确认事实 | 体验判断与建议 |
|---|---|
| 1366×768 且 Copilot 打开 | 既有截图 `artifacts/p055-05a/operations-zh-CN-light.png` 显示主区约 880px，内容基本占满主区 | 此时居中影响较小，主要受分栏空间约束 |
| 宽屏或 Copilot 关闭 | 当主区超过 72rem，通常的 `.page` 将保持固定上限；角色页上限为 90rem。新增宽度转成左右留白 | 对列表、审计、任务等高密度工作区，表格列可能被压缩且横向空间闲置；角色矩阵也应单独做宽屏候选验证 |
| 阅读、偏好与短表单 | 目前也使用 `.page`；文字描述自身上限为 44rem | 有限宽度有利于阅读，适合保留受控行宽，但页面容器是否居中应按实际构图审查 |
| 平台页内导航 | Tab 与页面各自设置居中 72rem | 改页面宽度时须同步设计 Tab 对齐，避免 Tab 和标题错位 |

建议在下一批先以用户、任务、审计、系统监控、设置等现有页面做宽屏截图候选，对比“数据页随主区展开，文字区保持可读行宽”的页面模式。具体宽度、对齐和全局 CSS 改动属于人工视觉决策，本次不实施。当前正式视觉基线只覆盖设置页的 1366×768 四张 `apps/frontend/e2e/visual-baselines/darwin/settings-*.png`，不足以证明宽屏布局理想。

## 交互模式对照

| 模式 | 当前实现与差异 | 建议 |
|---|---|---|
| 搜索、筛选、分页 | 用户 `features/accounts/users-page.tsx:248-391` 和审计 `features/audit/index.tsx:302-433` 使用局部筛选与前后翻页；任务 `features/tasks/index.tsx:45-73,162-358` 把页码放在 URL。三者的查询合同、权限和列不同 | 先统一“筛选生效重置页码、刷新和返回后的状态”验收语义，UI 结构可复用既有 DataTable，数据状态仍归业务模块 |
| 排序、批量操作 | 共享 `components/ui/data-table.tsx:1-49` 是只读原生表格组合，仅接受列渲染和行数据。未发现通用排序或批量操作控件 | 标记未实现，真实业务需求出现后再定接口 |
| 页内导航 | 身份与运维由 `features/workbench/platform-page-tabs.tsx:49-101` 根据 URL、片段及查询参数选中；审计分类在 `features/audit/index.tsx:259-334` 由页面局部状态驱动 | 明确审计分类是否需要分享、刷新和返回恢复。若需要，再迁到 URL，不要为一致性机械改写 |
| 表单与错误 | 账号 `features/accounts/fields.tsx:8-59` 有 Field、FormError、AccountForm；角色、配置、项目和任务各自组合有标签原生字段与错误。样式共享 `.role-input` | 把标签、关联错误、提交中与失败恢复写入统一模式。提取跨模块 Field 前先验证真实 API 差异 |
| 危险操作与确认 | 角色、用户、任务、项目复用 `components/ui/dialog.tsx`，确认文案和等待状态在各 feature 内 | 统一可访问标题、影响说明、焦点恢复和重复提交规则，保留各业务权限与后端校验 |
| 成功、失败与空态 | 共享 `components/ui/feedback.tsx` 提供 LoadingState、EmptyState、ErrorState；Sonner 给操作反馈；账号 FormError 独立处理字段上下文 | 规范何时使用页面错误、字段错误和 toast，避免错误只作为短暂通知 |
| 权限限制 | 路由与侧栏按模块声明的权限过滤，多个页面通过 `features/auth/access-denied.tsx` 表示拒绝；后端 API 实施授权 | 在资产门户展示权限状态时引用实际守卫与反馈，不把隐藏导航当授权实现 |
| 异步任务与刷新 | 任务状态及 `<progress>` 在 `features/tasks/presentation.tsx:46-81`；健康与任务有 SSE/刷新逻辑，其他列表按查询缓存与 mutation 失效 | 分别标注“实时”“手动”“缓存失效”的页面行为，避免用统一自动刷新承诺概括所有页面 |

## 页面与布局模式

公共 Application Shell、侧栏、面包屑、命令面板、Copilot 分栏在 `features/workbench/shell.tsx:57-355`。`components/ui/tabs.tsx` 和 `platform-page-tabs.tsx` 组合平台内导航。`.page`、`.page-title`、`.page-description`、`.page-card` 属于全局布局类；DataTable 提供命名横向滚动区。`docs/design/PAGE-PATTERNS.md` 已总结列表、详情、编辑、配置与概览模式。

页面专有结构包括角色双列与权限矩阵 `features/roles/index.tsx`、配置左侧目录和右侧编辑区 `features/configuration/index.tsx:415`、项目作用域布局 `features/projects/scope.tsx:57-154`。弹窗通过公共 Dialog，当前生产源码未发现 Drawer/Sheet 组件，也未发现图表组件。它们应在清单中标记“未实现”，不得展示为已交付资产。

## 动效一致性

浮层淡入、缩放与方向滑入使用 `tw-animate-css`，按钮、导航 hover 与 focus 使用 CSS 过渡，加载与骨架分别使用 spin 和 pulse。`--motion-fast:140ms` 仅在工具行背景过渡使用，Dialog 则使用 `duration-200`。全局 `prefers-reduced-motion` 有缩短处理。建议先在资产清单逐项登记触发方式、时长和减少动态效果，再判断是否需要统一少量 Motion Token；当前没有页面过渡和统一 easing 规范。

## 测试覆盖边界

`tests/ui-governance.test.ts` 检查公共源码目录与部分静态样式，`tests/foundation.test.tsx` 直接测部分反馈组件。共享 Story 有 `feedback.stories.tsx` 和 `list-management.stories.tsx`，设置 feature 另有一条 Story。浏览器测试覆盖主要工作流、键盘、主题、语言和部分 axe 检查。正式像素基线只覆盖设置页，页面间一致性仍需维护者按候选截图审查。现有证据不能支持“全部组件均有独立交互测试”或“所有页面均有视觉回归”的结论。
