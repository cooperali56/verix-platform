# ADR-0006 · 模块通信与事务事件

状态为 Proposed，等待架构审核。日期为 2026-12-01。

## 上下文

Foundation 的同事务审计、状态推进和维护操作已有清晰的 SQLAlchemy 事务入口。跨模块调用借用 Session，调度用 PostgreSQL 持久化状态协调 RabbitMQ 投递。新增业务协作前需要明确生命周期，区分数据一致性与提交后通知。

## 决策

同步查询与命令沿用公开接口和现有 Session 管理。审计仍与关键业务写入原子提交。为确有多个处理方的用例提供显式、类型化进程内分发，由事务所有者选择接入。提交前处理串行参与当前事务，提交后处理从已提交状态出发并单独报告失败。模块依赖通过现有 Manifest 声明，经用例装配提供给订阅校验。当前仅通过受控探针登记事件。

## 参考实践与取舍

- Spring Modulith 的事务监听阶段区分提交前后。采用相同的阶段语义。其出版登记表和重新投递面向可靠送达需求，本批次保留设计条件。 [Spring Modulith Events](https://docs.spring.io/spring-modulith/reference/events.html)
- SQLAlchemy 的事务上下文负责提交、回滚及 Session 生命周期。沿用 `async_sessionmaker.begin()`，借用方可 flush，并发协程持有独立 Session。 [Session Basics](https://docs.sqlalchemy.org/en/20/orm/session_basics.html) · [Session Transactions](https://docs.sqlalchemy.org/en/20/orm/session_transaction.html) · [AsyncIO](https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html)
- Microsoft DDD 提供延迟收集事件及提交前后处理的取舍。采用在用例边界收集的方式，当前实体保持现有模型。 [Domain events design](https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation)
- Modular Monolith with DDD 展示模块内事件与跨模块集成通知，以及 Outbox、Inbox 的可靠性配套。采用边界区分。现有 Celery 持久化任务优先承接可表达为明确任务的需求，多订阅者可靠投递等需求出现时再评估 Outbox。 [Modular Monolith with DDD](https://github.com/kgrzybek/modular-monolith-with-ddd)

## 后果

提交后处理受当前进程生命周期约束。处理失败或进程退出可造成通知遗漏。受控探针验证语义，现有业务路径继续直接协作。变更涉及代码与文档，数据库迁移和业务接口沿用 Foundation 基线。

[通信与事件规范](../standards/14-MODULE-COMMUNICATION.md)
