# 06 · 数据库、中间件与任务规范

## PostgreSQL
PostgreSQL 18 + psycopg 3 + SQLAlchemy 2.x + Alembic。API 采用异步 Session，见 [ADR-0002](../adr/0002-async-postgres.md)。不得在 async 路由中直接执行阻塞数据库操作。每个请求和任务独立使用 Session，事务由应用用例管理，禁止跨进程复用连接。连接池大小按实际压测与数据库总连接预算决定。

主键策略、命名约定、时区 UTC、created_at/updated_at、唯一性与 FK 需统一；权限和索引按实际查询设计。JSONB 用于合理的半结构化数据，不取代必要关系模型。禁止无依据软删除全表。迁移脚本审核后提交；已发布脚本不改写。CI 验证空库升级、模型漂移、迁移路径；有数据风险先备份并演练恢复，不声称所有迁移均可无损回滚。

## Redis / RabbitMQ
Redis 仅缓存、短时进度、限流等；明确 TTL、命名空间、最大内存策略；敏感信息不直接写入。RabbitMQ 用于 Celery broker，持久化队列与消息、消息确认和必要的重投策略需显式配置并测试；不公开管理端口；各环境账户隔离。

## Celery 基础任务
- Worker、Beat 独立于 API；Beat 同一调度域仅一个有效实例，避免重复触发。
- PostgreSQL 为任务权威记录；Redis 可作为临时结果后端/实时状态。建议状态：QUEUED、RUNNING、SUCCEEDED、FAILED、CANCEL_REQUESTED、CANCELLED；定义终态及合法转换。
- 提交返回 task_id（202 Accepted）；参数最小化、JSON 序列化，不传密钥或任意可执行函数。统一任务注册与队列路由。
- 使用幂等键、状态转换原子性、有限重试、退避及超时。需可靠交付的任务采用事务 outbox 或明确的可恢复补偿机制，覆盖 DB 提交后 broker 发布失败等窗口。
- 取消是协作式请求；已开始的任务不能保证瞬间停止。不得将 Celery revoke 当作所有任务都可安全强杀的保证。重启后有超时/孤儿任务识别与恢复方案。
- SSE 按权限订阅事件，携带事件 ID，支持断连重连、心跳；重连从持久化状态校准，不承诺 Redis Pub/Sub 无丢失。WebSocket 按需。
- P0 验证演示任务，不实现通用 DAG 或任意代码执行。复杂工作流后续评估 Temporal；Celery Canvas 仅简单编排。

## 部署与备份
Compose 默认使用私有网络、健康检查、命名持久卷、非默认凭据；生产备份使用 pgBackRest（按环境确认适用），上线前确定 RPO/RTO 并演练恢复。对象存储 SeaweedFS/S3、pgvector、FTS 按业务启用，不部署空闲服务。

## 实体标识

按[全局 ID 规范](12-ID-STANDARD.md)设置 PostgreSQL UUID 默认值、业务编号 Sequence、唯一约束和不可变保护。迁移保留已有主键及外键。
