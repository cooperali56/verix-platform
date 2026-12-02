# ADR-0001 · VERIX 平台架构与技术方向

状态：Accepted（技术方向在讨论中确认；实现细节未批准）
日期：2026-11-30

上下文：中小团队重度使用、长期维护、主要由多种 AI 编程工具协助开发。

采用 Python + FastAPI、React + TypeScript，自建前后端强约束脚手架。采用模块化单体、Monorepo、独立 Worker，以及 PostgreSQL、Redis、RabbitMQ、Celery。UI 采用 shadcn/ui、Tailwind 4 和双主题设计。详见[技术栈](../architecture/01-TECH-STACK.md)、[架构边界](../architecture/02-ARCHITECTURE.md)和[设计系统](../design/05-UI-DESIGN-SYSTEM.md)。

原因：统一 Python AI/测试生态，降低双语言后端维护成本；选择可控的现代设计系统和程序化质量门禁。候选 Spring Boot、Vue、整套后台模板、重型微服务不作为当前基线。

代价：工程底座与企业级公共组件需要自行搭建；身份安全、消息可靠性和模块边界需显式验证。没有实测证明某一框架对所有 AI 工具更优。

P04-01 的根工具链已完成兼容性核验，详见 [P04-01 记录](../progress/p04-01.md)。应用依赖、运行环境与安全仍按 [P04/P05 验收标准](../progress/11-ACCEPTANCE-CRITERIA.md)验证。需调整本决策时，另建 ADR 记录影响、迁移与回退，经批准后更新索引和受影响规范。
