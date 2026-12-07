# ADR-0009 · UI/UX 设计体系与组件治理

状态为 **Superseded**（Frontend 1.0 已归档；由 [ADR-0012](0012-frontend-v2-foundation.md) 取代）。日期为 2026-12-01。

## 上下文

VERIX 已使用 React、Tailwind CSS、shadcn 风格组件源码、Radix Primitives、Lucide、Sonner、Storybook 与 Playwright。P055-04 导航及四组 macOS 截图基线已验收。后续 AI 开发需要从一个入口找到有效 Token、可复用组件及页面模式，并对常见违规提供反馈。

现有控件、样式和视觉基线已覆盖主要界面。表格周边的筛选、查询和分页在多个模块重复出现，后端合同和用户操作各有差异。表单字段主要复用共享输入外观，标签、关联错误和业务校验由 feature 组合。现有展示页和 Storybook 提供预览，新增能力可复用同一套主题与密度设置。

## 决策

以现有 CSS Variables 和 Tailwind 映射为运行时视觉源，以组件源码和目录为参数维护入口。公共基础层承接通用语义与交互原语，通用组合承接跨业务的展示模式，feature 保留业务规则。新共享抽取以真实重复、稳定参数与明确测试为条件。页面模式提供组合指南，优先使用已有实现。

Storybook 沿用已配置的应用样式，隔离展示实际组件组合。ESLint、Vitest 及 Playwright 分别验证依赖、可检测的样式规则和实际渲染。人工确认负责复杂交互、全局视觉和预期截图差异。P055-04 路由与导航继续沿用。

## 外部调研与取舍

| 官方来源 | 本批使用 | 保留现有实现的原因 |
|---|---|---|
| [Ant Design 设计概述](https://ant.design/docs/spec/overview/) | 使用企业页面模式降低重复设计成本 | VERIX 已有视觉语言、路由与组件实现，换库会增加视觉回归与迁移成本 |
| [Carbon 组件检查清单](https://www.carbondesignsystem.com/getting-started/contributing/component-checklist) | 将场景、可用性、代码、测试和文档纳入组件验收 | 现阶段用规范与现有检查完成，独立设计资产等级和发布流水线没有实际消费者 |
| [Pajamas 贡献流程](https://design.gitlab.com/contribute/contributing/) 与 [开发指南](https://design.gitlab.com/get-started/develop/) | 先检索复用资产，审视共性后再增加组件，将设计规则和实际源码关联 | GitLab UI 与其工作流针对 GitLab，VERIX 用现有仓库规范和组件包 |
| [Playwright 视觉比较](https://playwright.dev/docs/test-snapshots) | 使用固定环境采集，单独生成候选，按已人工确认基线复验 | 现有项目配置已按平台保存截图，沿用严格比较和人工审核 |
| [shadcn/ui 主题](https://ui.shadcn.com/docs/theming) 与 [Tailwind Theme Variables](https://tailwindcss.com/docs/theme) | 使用 CSS Variables 与 Tailwind 语义工具类映射 | VERIX 现有双主题值已验收，通用预设色盘和全局样式替换会改变外观 |
| [Radix 无障碍](https://www.radix-ui.com/primitives/docs/overview/accessibility) | 保留 Dialog、Dropdown 等原语提供的键盘与焦点语义，页面补充可访问名称 | 常规输入沿用原生 HTML。复杂交互应优先从现有共享包装获得已验证行为 |
| [Storybook Stories](https://storybook.js.org/docs/writing-stories) | 用隔离 Story 表示同一组件组合的真实状态 | 仓库已锁定 Storybook，沿用现有构建与工具栏 |

## 影响

组件目录与源文件同步维护，页面使用两种语言和两种主题验证。样式检查以可稳定自动判断的违规为范围，运行时可读性和交互体验由浏览器检查与人工验收共同覆盖。表格、分页和表单继续按实际需求演进。

[设计规范](../design/05-UI-DESIGN-SYSTEM.md) · [组件目录](../design/COMPONENTS.md) · [开发与验收清单](../design/UI-DELIVERY-CHECKLIST.md)
