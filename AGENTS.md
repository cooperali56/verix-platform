# VERIX 工程规则入口

工程名称为 `verix-platform`。VERIX 当前处于基础平台阶段，业务模块的准入见[验收标准](docs/progress/11-ACCEPTANCE-CRITERIA.md)。

## 开始任务

1. 查看 Git 状态和已有实现，保留用户未提交的改动。
2. 从 [TASKS](TASKS.md) 确认任务编号与授权范围，阅读 [PROJECT_STATUS](PROJECT_STATUS.md) 和相关批次的验证记录。一次仅执行一个已授权批次。
3. 阅读[技术栈](docs/architecture/01-TECH-STACK.md)、[架构与模块边界](docs/architecture/02-ARCHITECTURE.md)、[ADR](docs/adr/README.md)、[实施计划](docs/progress/10-IMPLEMENTATION-PLAN.md)与[验收标准](docs/progress/11-ACCEPTANCE-CRITERIA.md)。通过 [README](README.md#规范索引) 找到相关专项规范。前端工作先读 [Frontend 2.0 执行包](docs/frontend-v2/README.md) 与当前阶段文件。

## 执行与交接

按 [AI 协作规范](docs/standards/09-AI-DEVELOPMENT.md)处理授权、规则冲突、验证证据与交接。遵守已接受的技术栈和模块边界，复用已有组件，严格执行[质量门禁](docs/standards/08-TESTING-STANDARD.md)。实际运行适用检查，记录失败与未验证范围，更新 [TASKS](TASKS.md)、[PROJECT_STATUS](PROJECT_STATUS.md) 及必要的 [CHANGELOG](CHANGELOG.md)。完成本批次后等待下一次授权。

## Frontend 2.0 重建

VERIX 前端正在按 [docs/frontend-v2/](docs/frontend-v2/README.md) 执行包重建。Frontend 1.0（ORBIT V3）已归档，旧页面、路由、布局、组件、样式和资产清单均已删除，不得恢复、改名或搬运复用。

Phase 00（旧前端清理）、Phase 01（设计系统与工程基座）、Phase 02（登录页与认证流程）、Phase 02.5（Color System V2.1）与 Phase 02.5.1（登录页 Editorial 品牌区）已人工验收；Phase 03（全局应用框架与首页功能基线）与 Phase 03.1（Modern Workspace）已验收；Phase 03.2（Visual Refinement）已验收；Phase 03.3（Modular UI & Spatial Hierarchy）已验收；Phase 04（Design System V2.3 基线）已固化；Phase 05.1（系统设置/用户管理）已验收；Phase 05.1.1（全局导航与管理页视觉精修）已验收；Phase 05.1.2（Management UI Polish）已验收；Phase 06（角色管理 / 权限管理 / 用户角色联动）已实现；Phase 02.1 Visual Enhancement（Color System V2.2）已实现；Phase 05–06（个人设置 / 系统设置）已实现并等待人工验收。架构决策见 [ADR-0012](docs/adr/0012-frontend-v2-foundation.md)，色彩定义见 [Color System V2.2](docs/design/FRONTEND-V2-COLOR-SYSTEM.md)，组件与布局登记见 [前端 2.0 组件清单](docs/design/FRONTEND-V2-COMPONENTS.md)，开发入口见 [前端工程规范](docs/standards/04-FRONTEND-STANDARD.md)。

每次前端工作先读执行包 README、当前阶段文件和 [前端 AI 约束](docs/frontend-v2/AGENTS.frontend.md)，并遵守以下门禁：

- 一次只执行一个阶段；未经验收不得进入下一阶段，不得自行增加业务页面、依赖、架构迁移或后端变更。
- 不复制旧 UI，不搬运整套第三方后台模板；成熟基础能力按需评估。
- 产品语言为简体中文；默认深色、浅色可切换；深岩暖灰 × 矿物陶灰 × 焦糖浓棕 × 电光青柠 × 冰川科技蓝（Color System V2.2）；Modern Modular UI / Bento Grid、五种 Surface 容器、开放式欢迎区、轻量时间线、内嵌式 App Shell、低密度、单侧边栏与按需二级导航。
- 设计 Token 与公共组件由 Phase 01 统一定义。业务页面不得自造主题、重复组件或绕过 Token。
- 原型先于页面代码；正式设计未批准前不得开始对应页面编码。
- 页面只使用真实后端契约，不虚构数据或入口；不得修改认证、权限与安全机制。
- 复杂页面、新交互和全局视觉变更先提供预览并取得人工确认。
- 每阶段真实执行适用检查，记录结果、未执行原因、变更报告与回滚方式。
- 当前 `/` 重定向到 `/app`；`/app` 是正式首页与 App Shell，`/login` 是登录页，`/design` 是开发专用预览。后续业务页面必须同时提供已实现路由、真实数据和导航声明，禁止用占位页面填充菜单。

## 前端国际化

Frontend 2.0 当前以简体中文为产品语言。用户可见文案涵盖提示、错误、占位符及无障碍名称；品牌、代码和必要技术术语可保留原文。Phase 02 未引入 i18n 框架，是否恢复双语在后续阶段按真实页面需求决策；决策前不得散落重复文案或自建第二套翻译机制。详情见[前端工程规范](docs/standards/04-FRONTEND-STANDARD.md)。

## 实体 ID

新增实体、调整 API 标识或展示编号时，遵循[全局 ID 规范](docs/standards/12-ID-STANDARD.md)。

## 本地平台

本机常驻环境为 verix-dev，入口为回环 8080。验收和发布演练使用独立 Compose 项目、凭据和数据卷。发布前核实备份与回切路径，验收后清理临时资源。

## 后端模块

修改后端模块边界、公开契约、注册或数据表时，遵循[后端模块规范](docs/standards/13-BACKEND-MODULES.md)。

模块通信、借用 Session 和事件处理遵循[通信与事件规范](docs/standards/14-MODULE-COMMUNICATION.md)。

## 前端模块边界

Frontend 2.0 当前目录为 `app/`、`design-system/`、`layouts/auth-layout/`、`layouts/app-shell/`、`modules/auth/`、`modules/home/`、`modules/users/`、`modules/roles/`、`modules/permissions/`、`modules/account/`、`modules/platform/`、`pages/`、`shared/`；组件只从 `@/design-system` 导入，`design-system` 不反向依赖页面或业务模块。当前 `modules/home` 是首页模块，`modules/users` 是用户管理模块，`modules/roles` 与 `modules/permissions` 是用户与权限下的角色/权限管理模块，`modules/account` 与 `modules/platform` 是个人设置与平台设置模块；新增业务模块前先按 [前端工程规范](docs/standards/04-FRONTEND-STANDARD.md) 与 [ADR-0012](docs/adr/0012-frontend-v2-foundation.md) 确认边界。应用层负责组装，后端始终是授权最终裁决方。

## 导航与项目上下文

Frontend 2.0 的侧栏、顶部操作区、面包屑与用户菜单已在 Phase 03 建立，导航由 `src/layouts/app-shell/navigation.ts` 统一声明并按真实权限/已实现路由过滤。涉及项目路由、项目归属、权限和缓存时，继续遵循[导航与项目上下文规范](docs/standards/15-NAVIGATION-AND-PROJECT-CONTEXT.md)。

## 日常开发与发布

Git 提交的标题描述和正文使用简体中文，提交格式遵循[开发与版本发布规范](docs/standards/16-DEVELOPMENT-RELEASE.md#git-提交)。

日常 Vibe Coding 默认在原项目目录的 `dev` 分支与 8080 开发环境进行。Frontend 2.0 重建在独立的 `feat/frontend-v2` 分支进行，阶段验收后再按发布规范合并。开发命令、固定提交工作区和版本晋升见[开发与版本发布规范](docs/standards/16-DEVELOPMENT-RELEASE.md)。
