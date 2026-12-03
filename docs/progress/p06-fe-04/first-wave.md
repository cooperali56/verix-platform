# P06-FE-04 · ORBIT V3 应用框架与工作台

2026-12-03 确认以 VERIX-ORBIT-V3 为视觉参考，首批迁移正式 Application Shell 和工作台。独立样板已下线，[历史记录](preview.md)保留。

## 实现

- 顶部胶囊以现有模块声明和权限生成快捷入口。侧栏继续提供完整导航，平台组和项目深链接维持现有规则。
- 悬浮 Command Dock 提供命令搜索、工作台入口和 Copilot。命令面板保留键盘快捷键与关闭后的焦点恢复。桌面 Copilot 可调整宽度，窄屏使用对话框。
- 工作台采用 7:5 的非对称 Bento，窄屏堆叠。品牌区域使用动态轨道、网点纹理与紫色局部光感，并遵循系统减少动态效果偏好。
- 深浅两套 ORBIT 材质和辅助色限定在共享外壳和工作台。酸黄绿用于品牌与主要动作，紫色用于智能场景，冰蓝用于服务连接，暖橙用于外观入口，粉色和钛灰蓝用于轨道和纹理。健康状态继续沿用语义色及文本。
- 服务拓扑、微型状态条和健康服务计数来自现有健康查询，实时更新沿用原有 SSE。Copilot 保持可打开，面板显示集成状态。组件实验室内页、登录页和管理页内容留待后续批次。

## 验证与验收

- 前端类型、ESLint、Prettier、资产清单和构建通过。模块注册、模块边界和 UI 治理 33 项检查通过。Vite 仍提示入口包大于 500 kB。
- 本机 8080 Chromium 工作台专项覆盖键盘与焦点、命令导航、权限可见性、服务状态、深浅主题、axe、窄屏 Copilot，以及 390、1280、1440、1920 像素宽度。验证使用明确的账号和健康接口 fixture。真实账号、项目切换和实时健康集成未在本批次复验。
- 视觉候选使用与专项测试相同的 fixture。见[深色](../../../artifacts/p06-fe-04/first-wave/dark.png)、[浅色](../../../artifacts/p06-fe-04/first-wave/light.png)和[组件页外壳](../../../artifacts/p06-fe-04/first-wave/components-dark.png)。
- 待人工验收正式视觉差异。原视觉基线保留，待候选获确认后再更新。

## 原稿对照复验

按 VERIX-ORBIT-V3.html 调整正式框架。工作台默认全宽，侧栏由品牌区按钮打开，Copilot 由悬浮命令栏打开。顶部保留圆角悬浮框、胶囊导航和工作区控件。首页还原点阵球体、电光紫轨道、7:5 首行、橙色快捷操作、亮绿色资产卡、工作区卡和底部横条。

Chromium 以 1536 × 1024 截取原稿与本机实现，均使用减少动态效果。实现截图使用中文与固定权限、健康接口 fixture。导航项来自真实模块与权限，服务卡使用当前依赖状态，原稿的模拟趋势换成状态微图，底部模拟活动换成资源入口。资产数量读取登记清单。这些业务差异及文本长度会影响局部像素。

- 深色：[原稿](../../../artifacts/p06-fe-04/replica/reference-dark.png) · [实现](../../../artifacts/p06-fe-04/replica/implementation-dark.png)
- 浅色：[原稿](../../../artifacts/p06-fe-04/replica/reference-light.png) · [实现](../../../artifacts/p06-fe-04/replica/implementation-light.png)

本轮前端检查和构建通过，模块与 UI 治理 33 项通过，Chromium 工作台与响应式国际化 17 项通过。真实账号集成和正式视觉基线留待人工验收阶段。

## 前端资产与复用规则

首批应用框架与工作台已获人工确认。前端资产门户在现有权限及深链接下使用 ORBIT 分类导航、场景色样、组件索引和点阵预览。开发规范同步展示 [ORBIT 新页面复用规则](../../design/PAGE-PATTERNS.md#orbit-新页面复用规则)。

Chromium 预览使用权限 fixture，覆盖[深色组件详情](../../../artifacts/p06-fe-04/studio/components-dark-1440.png)、[浅色设计语言](../../../artifacts/p06-fe-04/studio/design-light-1440.png)和[窄屏开发规范](../../../artifacts/p06-fe-04/studio/guidelines-dark-390.png)。专项测试截图输出至当次 Playwright 报告。首次运行刷新了旧验证目录中的生成截图，正式视觉基线未更新。
