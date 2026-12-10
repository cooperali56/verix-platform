# VERIX 工程规则入口

工程名称为 `verix-platform`。本文件是所有 AI 工具与开发者的共用规则入口；专项细则按需查阅 [README 规范索引](README.md#规范索引)、[技术栈](docs/architecture/01-TECH-STACK.md)、[架构边界](docs/architecture/02-ARCHITECTURE.md) 与已接受的 [ADR](docs/adr/README.md)。

## 开始任务

1. 先查看 `git status` 与当前分支，**保留用户未提交的改动**。
2. 按任务风险选择对应流程等级（L1 / L2 / L3），只读取与本次任务直接相关的文档和代码，无需在简单任务中通读全部历史进度。

## 分级开发流程

详见 [AI 协作规范](docs/standards/09-AI-DEVELOPMENT.md)：

| 等级 | 典型场景 | 开工确认 | 验证与留痕 |
|---|---|---|---|
| **L1 轻量改动** | 修 Bug、文案/样式微调、单点小增强 | 直接实施 | 跑受影响的静态检查与单测；简短回复结果，不写批次报告，不动状态文档 |
| **L2 标准功能** | 常规新接口、新页面、已有模块功能扩展 | 1 段话对齐范围与接口契约 | 前后端闭环（改后端接口后运行 `make api-generate`）+ 日常快门禁；里程碑节点再更新进度 |
| **L3 架构/高危变更** | 新核心模块、认证/权限/安全、核心依赖、破坏性 DB 迁移、设计系统基座重构 | 先出简短方案/ADR 获批再动工 | 完整回归 + 回滚说明；同步更新 ADR、现状文档与必要的 [CHANGELOG](CHANGELOG.md) |

## 核心工程边界

- **后端与数据**：遵循[后端模块规范](docs/standards/13-BACKEND-MODULES.md)（单模块数据所有权、公开面与 Manifest 注册）、[通信与事件规范](docs/standards/14-MODULE-COMMUNICATION.md)与[全局 ID 规范](docs/standards/12-ID-STANDARD.md)。后端始终是授权最终裁决方。
- **前后端契约**：前端只对接真实后端契约，不虚构接口/数据或用占位页填充菜单；禁止手改 `apps/frontend/src/api/generated/schema.d.ts`，接口变更通过 `make api-generate` 同步并用 `make api-check` 校验。
- **前端通用不变量**：
  - 产品语言默认简体中文（品牌、代码和必要技术术语可保留原文）。
  - 公共组件统一从 `@/design-system` 导入，`design-system` 不反向依赖页面或业务模块；不修改认证协议、Cookie 策略与 CSRF 安全机制。
  - 导航与项目上下文遵循[导航与项目上下文规范](docs/standards/15-NAVIGATION-AND-PROJECT-CONTEXT.md)，路由按真实权限与已实现页面声明。
  - 具体配色、布局与页面视觉设计不写死在本文件，以 `docs/design/` 及当前分支确认的设计方案为准。
- **前端探索期 vs 固化期**：
  - **探索 / 重构期**：允许快速迭代界面、组件与交互原型，只需保证编译、类型检查和真实核心链路可用，暂不强制锁像素级视觉基线、不写过程验收文档。
  - **固化 / 收口期**：界面方向拍板后，集中补齐关键单测与核心业务 E2E、清理废弃代码、更新组件与设计文档，并按需锁核心页面视觉快照。

## 质量与安全红线

- 按[测试与质量门禁](docs/standards/08-TESTING-STANDARD.md)区分**日常快门禁**与**合入/发版重门禁**。
- 实际运行适用检查，失败或未执行项必须如实披露（标注 `NOT RUN` 及原因）；禁止删除测试、弱化断言、伪造结果或绕过权限。
- 未经明确授权，不擅自提交/推送远程分支，不使用破坏性 Git 命令覆盖他人工作，不操作常驻数据卷或生产环境。

## 开发环境与 Git

- 本地常驻开发栈为 `verix-dev`（`make dev-up` / `make dev-migrate`，入口 `http://127.0.0.1:8080`）；发布与验收演练使用独立隔离环境。
- Git 提交遵循 Conventional Commits + 简体中文：`type(scope): 简体中文描述`，详见[开发与版本发布规范](docs/standards/16-DEVELOPMENT-RELEASE.md#git-提交)。
