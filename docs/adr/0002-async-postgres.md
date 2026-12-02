# ADR-0002 · FastAPI 使用 AsyncSession 与 psycopg 3

状态：Accepted（P04-04 授权范围内的实现决策）

日期：2026-11-30

## 上下文与取舍

同步 Session 可简化同步 Worker 的事务处理，FastAPI 异步路由若直接调用则会阻塞事件循环，需将数据库工作放进线程池。异步 Session 与 FastAPI 及其他异步客户端共享生命周期和取消语义，代价是调用方需显式 await，避免 ORM 懒加载等隐式 I/O。当前 Worker 尚未接入，API 不依赖 Worker 的 Session 实现。

## 决策

- 选用 SQLAlchemy 2.0 `AsyncSession` 与 psycopg 3 异步驱动。每个应用进程拥有连接池与 Session 工厂。每个请求或并行任务各用独立 Session，应用用例通过 `async with session.begin()` 显式管理提交和回滚。请求结束关闭 Session。
- 默认池大小为 5、溢出上限为 5，启用连接预检。总连接预算需按进程数、使用场景和负载核验。
- Alembic 使用同一驱动、独立 `NullPool` 和 `AsyncConnection.run_sync`。初始版本只建立迁移版本表。后续模型使用共享 `Base.metadata`，待对应模块引入定义后注册到迁移环境。
- Worker 批次按自身执行模型选择适配器，每个进程独立初始化连接资源。

## 验证与回退

验证命令与结果见 [P04-04](../progress/p04-04.md)。若需要更换 API 会话模式，另立 ADR 并核验并发、事务及迁移行为。现有迁移历史可保留，数据库无需仅因会话模式变化而迁移数据。

参考 [SQLAlchemy 异步 ORM](https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html#using-asyncsession-with-concurrent-tasks)和 [Alembic asyncio 配置](https://alembic.sqlalchemy.org/en/latest/cookbook.html#using-asyncio-with-alembic)。
