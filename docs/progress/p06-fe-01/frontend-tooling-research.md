# 前端资产展示工具与设计体系初步调研

调研日期 2026-12-02。评价基线为 VERIX 已锁定的 React 19.3.1、Vite 8.4.0、Storybook 10.6.9、Tailwind CSS 4.3.5 和现有组件源码，见 `apps/frontend/package.json`。本次查阅官方文档和项目 GitHub 仓库，未安装候选工具或运行兼容性 POC。以下“支持”表示上游官方能力，不表示 VERIX 已配置。

## 当前 VERIX 工具事实

`.storybook/main.ts` 目前使用 `@storybook/react-vite` 与 `@storybook/addon-a11y`；`.storybook/preview.tsx` 为 Story 提供语言、主题和密度切换。源码只有 `components/ui/feedback.stories.tsx`、`components/ui/list-management.stories.tsx` 和 `features/settings/settings.stories.tsx` 三个 Story 文件。`storybook-tests/list-management.spec.ts` 通过 Playwright 测试列表 Story，`Makefile:143-145` 的 `test-storybook` 已进入 CI。应用视觉回归由 `e2e/visual.spec.ts` 和 `make visual` 完成。当前没有配置 Storybook 自动文档、MCP 附件或独立的 Storybook 视觉回归服务。

## 展示工具比较

| 方案 | 隔离展示、属性调试与文档 | 交互与视觉测试 | 门户和 AI Agent 接入 | VERIX 集成及维护判断 | 许可证 |
|---|---|---|---|---|---|
| Storybook 10 | 已在仓库运行。官方 Controls 可调 Args；Autodocs 需配置 Docs addon 和相应 tags。支持 iframe 嵌入 Story/文档 | 官方 Interaction Testing 可定义 play 流程。视觉测试可用现有 Playwright，官方 Chromatic 集成属于额外服务与配置 | 直接链接或 iframe 嵌入现有 Story。10.3 起上游提供 React MCP preview，当前 VERIX 10.6.9 未安装该 addon | 最低增量成本，先补实际资产 Story、说明和测试；验证新增 addon 与 CI 成本后再启用 | MIT。来源见下方链接 |
| Ladle | Vite + React，支持 CSF 风格故事、Controls 与 MDX | 官方给出 `meta.json` 遍历故事并用 Playwright 截图的方案；交互测试需要自行组合 | 可链接独立展示站；`meta.json` 可作部分故事索引，门户仍需自有资产元数据 | 需引入并维护第二条展示构建/测试链，已有 Story 迁移程度待 POC | MIT。来源见下方链接 |
| Histoire | 官方 React 集成适配 React 18/19 与 Vite 7/8，当前 React 指南标注 1.0-beta.2+。提供 Controls、Markdown 文档与嵌入 SDK/iframe | 官方提供视觉比较命令与 CI 工作流，交互需核实 VERIX 的测试场景 | 官方提供 MCP 与嵌入能力 | 功能匹配度较高，但 Beta 阶段和并行工具链增加维护成本；需核实当前 Stories 可复用性 | MIT。来源见下方链接 |

Storybook 官方一手资料：[Controls](https://storybook.js.org/docs/10/essentials/controls)、[Autodocs](https://storybook.js.org/docs/writing-docs/autodocs)、[Interaction Testing](https://storybook.js.org/docs/writing-tests/interaction-testing)、[iframe 嵌入](https://storybook.js.org/docs/10/sharing/embed)、[视觉测试](https://storybook.js.org/docs/writing-tests/visual-testing/)、[10.3 React MCP 预览公告](https://storybook.js.org/blog/storybook-10-3/)、[源码与许可证](https://github.com/storybookjs/storybook/blob/next/LICENSE)。

Ladle 官方一手资料：[官网](https://ladle.dev/)、[Controls](https://ladle.dev/docs/controls/)、[MDX](https://ladle.dev/docs/mdx/)、[视觉快照方案](https://ladle.dev/docs/visual-snapshots/)、[GitHub 仓库](https://github.com/tajo/ladle)。Histoire 官方一手资料：[入门与版本要求](https://histoire.dev/guide/getting-started.html)、[React 集成](https://histoire.dev/guide/react/getting-started)、[Controls](https://histoire.dev/guide/react/controls)、[视觉测试](https://histoire.dev/guide/visual-testing)、[MCP](https://histoire.dev/guide/mcp)、[嵌入](https://histoire.dev/guide/embedding)、[许可证](https://github.com/histoire-dev/histoire/blob/main/LICENSE)。

## 设计体系与组件库比较

| 方案 | 可借鉴的已公开能力 | 与 VERIX 的关系 | 许可证与来源 |
|---|---|---|---|
| IBM Carbon | React 组件、主题、Token、图标及独立 Storybook，组件贡献流程具有较完整的设计、代码和测试检查 | 可参考资产说明、状态与验收结构；整体引入会带来另一套组件和 Token，需替换或并存现有实现 | Apache-2.0。[React 包](https://github.com/carbon-design-system/carbon/tree/main/packages/react)、[主题包](https://github.com/carbon-design-system/carbon/tree/main/packages/themes)、[Storybook](https://react.carbondesignsystem.com/)、[许可证](https://github.com/carbon-design-system/carbon/blob/main/LICENSE) |
| Ant Design | 成熟企业组件、表格/表单规范、ConfigProvider 全局及组件 Token | 可参考高密度页面与复杂交互文档；直接引入会增加第二套组件风格和 Token 治理 | MIT。[组件总览](https://ant.design/components/overview/)、[主题定制](https://ant.design/docs/react/customize-theme/)、[许可证](https://github.com/ant-design/ant-design/blob/master/LICENSE) |
| Material Design 3 | Token、布局、动效及跨平台设计指导；它是设计规范和生态 | 可参考交互术语与动效表达；若选 MUI React 实现，需另引入组件与 Emotion 样式依赖 | Material 文档许可依内容为 Apache-2.0 或 CC BY 4.0，MUI 为 MIT。[Material foundations](https://m3.material.io/foundations/)、[Motion](https://m3.material.io/styles/motion)、[许可说明](https://m3.material.io/get-started)、[MUI 安装](https://mui.com/material-ui/getting-started/installation/)、[MUI 许可证](https://github.com/mui/material-ui/blob/master/LICENSE) |

## 能力匹配与推荐

| 目标能力 | 当前 VERIX | V0.1 推荐验证路径 |
|---|---|---|
| 同源码隔离展示 | 已有 Storybook 与三个 Story | 扩展现有 Story，使门户索引指向生产组件的 Story |
| 实时预览、Props 调试 | Storybook Controls 上游支持，当前 Args 覆盖有限 | 优先给高复用组件补代表性 Args 与状态；复杂业务场景保留专用 Story |
| 自动文档 | 未配置 Autodocs | 评估 Docs addon、文档生成覆盖和构建成本，保留人工维护的业务约束说明 |
| 交互及视觉回归 | 已有 Playwright Story 测试和应用截图基线 | 扩大必要 Story 的行为覆盖，视觉基线按维护者确认流程增加 |
| Token、动效、布局展示 | 现有 `/components` 仅有少量 Token/反馈样例 | 门户从静态 manifest 索引源码、规范与 Story；展示内容标明已实现状态 |
| AI Agent 检索 | 现有组件目录为人读 Markdown，机器索引缺失 | JSON manifest 提供稳定 ID、路径、状态、消费者与测试，先供仓库内检索；MCP 后续 POC |

建议以现有 Storybook 加原生资产门户作为 V0.1 候选架构。此建议基于当前已付出的集成成本，不是对 Ladle/Histoire 的性能、兼容性或长期维护结论。候选工具若进入后续实施，需要用同一组真实 VERIX 组件、两种主题、CI 构建和嵌入场景做 POC。Carbon、Ant Design 与 Material Design 当前适合作为规范参考，是否引入其中组件库属于更高风险的设计系统决策。
