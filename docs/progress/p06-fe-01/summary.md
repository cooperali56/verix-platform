# P06-FE-01 · 前端架构与资产盘点交付摘要

调查日期 2026-12-02。用户授权名称为“P06-01：VERIX 前端架构与资产全面盘点”。仓库原 `TASKS.md:31` 及实施计划已把 P06-01 用于“首个业务模块需求设计”，两者编号冲突。本次文档目录暂用 `p06-fe-01`，未改原 P06-01 的编号与目标，待维护者决定正式编号。

## 完成内容

以 `dev` 分支 `fd6c543e06c54455b2c5f53aa034c9f8a6baf221` 为代码基线，完成架构、设计语言、组件、布局、动效、交互、页面、开发规范及开源方案调查，并形成机器可读清单和 V0.1 建设草案。调查开始时 Git 工作区干净。P055-07A 的常驻开发环境记录为 `verix-dev` / 8080，本批未启停服务、未修改业务源码或配置。

| 口径 | 数量 |
|---|---:|
| 共享组件族 | 18 |
| 业务模块具名组件 | 66 |
| 页面范例 | 16，其中用户指定 11 |
| 布局、动效、交互模式 | 8、8、7 |
| Token 组与规范入口 | 7、8 |

组件总计 84 项，按共享组件族与业务具名 React 组件的不同粒度记录。页面、布局、动效等可与组件引用同一源码，不能把上述数字相加作为独立代码数量。共享 `Button`、`Dialog`、`DataTable`、`Feedback`、`Tabs`、`EntityID`、`ThemeMenu`、`LanguageMenu` 等可直接复用，实际 API、消费者、测试映射和问题见 JSON manifest。`SystemHealth`、`Preferences`、`MemberEditor` 已通过业务公开入口跨模块复用。

## 主要发现

1. 用户反馈的右侧主页面居中有直接代码原因。`design-system/styles.css:359-364` 对一般 `.page` 设置 72rem 最大宽度和自动左右边距；`features/workbench/platform-page-tabs.tsx:88` 给平台 Tab 再设同样约束。角色页在同一元素上把上限覆盖为 90rem，仍居中，宽屏时可能与 72rem 的 Tab 左边缘错位。数据页空间利用情况需候选截图与人工确认。
2. `DataTable` 实际是只读原生表格组合，旧规范将其写作 TanStack Table/Virtual。用户、审计、任务列表的筛选分页状态和 UI 组合存在差异；表单字段与错误反馈部分重复，但业务规则不同。
3. 现有 `/components` 为隐藏侧栏的简要展示页。现有 Storybook 可运行，但只有三条 Story 文件；正式视觉回归仅设置页四张 macOS 基线。Drawer/Sheet、图表、页面过渡和通用排序/批量表格未在生产源码实现。
4. 现有模块注册、显式依赖、共享原语、双语主题和质量门禁为门户接入提供基础。机器索引与资产状态治理尚无持续校验机制。本次 JSON 是人工审计快照，后续消费前需与源码互验。

## 方案判断

基于现有 React/Vite/Storybook 工程，V0.1 推荐以独立只读 feature 提供平台管理入口和八类资产索引，用现有 Storybook 展示同源组件、沿用现有 Playwright 检查。Storybook 自动文档、MCP、同源 iframe 嵌入和其他候选展示工具均需后续 POC。Carbon、Ant Design、Material Design 可作为模式与规范参考，当前不建议因资产门户引入第二套 UI 组件库。建议把页面宽度策略作为独立视觉决策，在数据密集、阅读和表单页面对比不同约束。

## 交付文件

| 文件 | 内容 |
|---|---|
| `frontend-architecture-audit.md` | 技术栈、工程结构、模块与 CI |
| `frontend-asset-inventory.md` | 组件、布局、动效、交互、页面及规范清单 |
| `frontend-asset-manifest.json` | 稳定 ID、源码、消费者、API、状态、覆盖与建议 |
| `frontend-design-tokens-audit.md` | Token、主题、排版与可访问性 |
| `frontend-consistency-audit.md` | 居中布局及交互一致性分析 |
| `frontend-tooling-research.md` | 官方与 GitHub 来源的开源方案比较 |
| `frontend-gap-analysis.md` | 缺口、风险与优先级 |
| `frontend-assets-v01-proposal.md` | V0.1 范围、边界、顺序与决策点 |
| `summary.md` | 本阶段摘要与证据边界 |

文件集中放在 `docs/progress/p06-fe-01/`，沿用仓库已有的分批验证记录位置。JSON 与 Markdown 同目录，便于后续门户和 Agent 读取。统计以 JSON 的 `counts` 和审计口径为准。

## 检查与未验证范围

本次使用静态源码、包声明、已有规范和历史记录进行调查；开源方案核查官方文档与 GitHub 仓库。交付前运行 Python 静态校验，结果为 9 个交付文件、138 个唯一资产 ID、84 条字段完整的组件记录，所有源码路径、组件行号、消费者文件和分类统计有效。`git diff --check` 通过。未运行前端构建、全量回归、宽屏实机视觉或候选工具 POC。历史 P055-07A 记录的安全门禁与人工最终验收事项仍以原批次为准。

本批完成后等待维护者审核编号、入口权限、Storybook 交付方式以及页面宽度视觉方案；不会自动进入实施。
