# VERIX 架构决策记录

| 决策 | 状态 | 范围 |
|---|---|---|
| [ADR-0001 平台架构与技术方向](0001-platform-baseline.md) | Accepted | 已确认技术方向，应用实现细节随批次验证 |
| [ADR-0002 FastAPI 使用 AsyncSession 与 psycopg 3](0002-async-postgres.md) | Accepted | API 的 Session、连接池和迁移生命周期 |
| [ADR-0003 同源浏览器认证与可撤销会话](0003-identity-sessions.md) | Proposed | JWT、刷新会话、Cookie、CSRF 与密钥管理 |

新决策使用 [ADR 模板](TEMPLATE.md)。提案为 Proposed，经明确批准后记为 Accepted。新决策替代既有决策时，将旧记录标记为 Superseded，并在两侧添加关联链接。

[ADR-0004 全局 ID 体系](0004-global-id.md) · Proposed

[ADR-0005 后端模块边界与显式组装](0005-module-boundaries.md) · Proposed

[ADR-0006 模块通信与事务事件](0006-module-communication.md) · Proposed

[ADR-0007 前端模块边界与状态所有权](0007-frontend-modules-and-state.md) · Superseded by ADR-0012

[ADR-0008 平台导航治理](0008-navigation-and-project-context.md) · Proposed

[ADR-0009 UI/UX 设计体系与组件治理](0009-ui-system-governance.md) · Superseded by ADR-0012

[ADR-0010 平台分组与 URL 驱动的页面标签](0010-route-driven-platform-navigation.md) · Superseded by ADR-0012

[ADR-0011 开发栈与发布工作区隔离](0011-dev-and-release-isolation.md) · Proposed

[ADR-0012 Frontend 2.0 工程基座与设计系统](0012-frontend-v2-foundation.md) · Proposed
