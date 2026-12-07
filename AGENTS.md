# VERIX 工程规则入口

工程名称为 `verix-platform`。VERIX 当前处于基础平台阶段，业务模块的准入见[验收标准](docs/progress/11-ACCEPTANCE-CRITERIA.md)。

## 开始任务

1. 查看 Git 状态和已有实现，保留用户未提交的改动。
2. 从 [TASKS](TASKS.md) 确认任务编号与授权范围，阅读 [PROJECT_STATUS](PROJECT_STATUS.md) 和相关批次的验证记录。一次仅执行一个已授权批次。
3. 阅读[技术栈](docs/architecture/01-TECH-STACK.md)、[架构与模块边界](docs/architecture/02-ARCHITECTURE.md)、[ADR](docs/adr/README.md)、[实施计划](docs/progress/10-IMPLEMENTATION-PLAN.md)与[验收标准](docs/progress/11-ACCEPTANCE-CRITERIA.md)。通过 [README](README.md#规范索引) 找到相关专项规范。UI 工作先读 [DESIGN](DESIGN.md)。

## 执行与交接

按 [AI 协作规范](docs/standards/09-AI-DEVELOPMENT.md)处理授权、规则冲突、验证证据与交接。遵守已接受的技术栈和模块边界，复用已有组件，严格执行[质量门禁](docs/standards/08-TESTING-STANDARD.md)。实际运行适用检查，记录失败与未验证范围，更新 [TASKS](TASKS.md)、[PROJECT_STATUS](PROJECT_STATUS.md) 及必要的 [CHANGELOG](CHANGELOG.md)。完成本批次后等待下一次授权。

## UI/UX 与公共组件

**ORBIT V3 Chromatic 是 VERIX 默认设计体系。** 每次新增、修改或评审前端页面、组件和交互时，直接应用 [DESIGN](DESIGN.md) 与 [ORBIT 页面复用规则](docs/design/PAGE-PATTERNS.md#orbit-新页面复用规则)，无需用户重新指定。优先复用应用框架、共享语义 Token 和已登记模式。修改已有页面时，按当前任务范围收敛涉及的区域。

开发页面前查询 [DESIGN](DESIGN.md)、[公共组件目录](docs/design/COMPONENTS.md)与[页面模式](docs/design/PAGE-PATTERNS.md)。优先复用既有模式、公共组件和 Design Token。新增公共组件须说明已有能力缺口和真实复用场景，并补充参数用法、示例和测试。

开发前端业务模块时，先查询[前端资产清单](docs/progress/p06-fe-01/frontend-asset-manifest.json)与平台管理中的「前端资产」，确认已有设计语言、组件、布局及交互模式。具有跨模块复用价值的新资产须登记同一清单，补充生产源码路径、示例和必要测试，运行 `pnpm --filter @verix/frontend assets:check`。

复杂页面、新交互和全局视觉变更先提供预览并取得人工确认。禁止擅自修改全局样式、导航、主题或引入 UI 组件库。正式视觉差异先排查原因，禁止通过更新截图基线掩盖缺陷。按 [UI/UX 开发与验收清单](docs/design/UI-DELIVERY-CHECKLIST.md)记录检查证据。

## 前端国际化

所有用户可见的前端文案必须通过 i18next 与 react-i18next 从业务模块翻译资源读取，涵盖提示、错误、占位符及无障碍名称。新增或修改文案时同步维护简体中文和英文。品牌、代码和必要技术术语可保留原文。详情见[前端工程规范](docs/standards/04-FRONTEND-STANDARD.md#国际化)。

## 实体 ID

新增实体、调整 API 标识或展示编号时，遵循[全局 ID 规范](docs/standards/12-ID-STANDARD.md)。

## 本地平台

本机常驻环境为 verix-dev，入口为回环 8080。验收和发布演练使用独立 Compose 项目、凭据和数据卷。发布前核实备份与回切路径，验收后清理临时资源。

## 后端模块

修改后端模块边界、公开契约、注册或数据表时，遵循[后端模块规范](docs/standards/13-BACKEND-MODULES.md)。

模块通信、借用 Session 和事件处理遵循[通信与事件规范](docs/standards/14-MODULE-COMMUNICATION.md)。

## 前端模块边界

前端业务代码放在 `features/<id>/`，跨模块导入使用已声明依赖的公开入口。路由及模块元数据由 App 组装。在 [前端工程规范](docs/standards/04-FRONTEND-STANDARD.md#模块边界与接入) 查阅接入清单及 [API 与缓存治理](docs/standards/04-FRONTEND-STANDARD.md#api-与缓存治理)，配套执行前端架构测试。

## 导航与项目上下文

导航入口由前端模块清单声明，按业务空间、平台管理、开发工具及底部个人中心布局。新增业务模块通过声明加入业务空间。平台组内切换由 URL 驱动并保留原深链接，每个入口继续使用现有权限。页面入口、标题与面包屑按导航规范维护，共享工作台偏好只保存布局相关状态。涉及项目路由、项目归属、权限和缓存时，遵循[导航与项目上下文规范](docs/standards/15-NAVIGATION-AND-PROJECT-CONTEXT.md)。接入前后端模块时分别验证权限、项目切换和跨项目访问。

## 日常开发与发布

Git 提交的标题描述和正文使用简体中文，提交格式遵循[开发与版本发布规范](docs/standards/16-DEVELOPMENT-RELEASE.md#git-提交)。

日常 Vibe Coding 默认在原项目目录的 `dev` 分支与 8080 开发环境进行。开发命令、固定提交工作区和版本晋升见[开发与版本发布规范](docs/standards/16-DEVELOPMENT-RELEASE.md)。
