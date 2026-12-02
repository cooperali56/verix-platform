# ADR-0004 · 技术主键与业务编号

状态：Proposed，随 P05-ID 提交验收。

## 背景

用户、角色和执行任务使用 UUID 建立关联，界面需要可读、可搜索、可复制的长期编号。VERIX 已锁定 PostgreSQL 18 与 Python 3.12。

## 决策

新建用户、角色和执行任务使用 PostgreSQL 18 原生 `uuidv7()` 默认值。SQLAlchemy 在 INSERT 时读取数据库生成的值，Python 3.12 负责解析和传递 UUID。Python 3.12 标准库支持 UUID v4 生成，UUID v7 生成由 PostgreSQL 提供，避免升级运行时或增加依赖。认证会话、令牌、登录记录、请求 ID 和审计事件沿用现有生成方式。

通过每类实体独立的 PostgreSQL Sequence 分配业务编号。Alembic 注册表维护表、前缀及回填排序，通用函数和触发器统一分配和保护编号。UUID 路径、外键、认证和授权继续使用原标识。API 在管理对象中增加 `business_number`。

## 后果

编号按分配递增，事务回滚、失败或删除可以产生空号，提交顺序可能与分配顺序不同。迁移在同一事务回填、创建唯一约束及触发器，会持有表锁。编号发布后采用前向迁移，保留序列和已分配编号。生产备份恢复须保留序列状态。

[PostgreSQL UUID 函数](https://www.postgresql.org/docs/18/functions-uuid.html) · [PostgreSQL Sequence 函数](https://www.postgresql.org/docs/18/functions-sequence.html) · [Python 3.12 uuid](https://docs.python.org/3.12/library/uuid.html)
