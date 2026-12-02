# 03 · 后端工程规范

## 模块与代码
- 后端包路径与模块依赖方向以[架构规范](../architecture/02-ARCHITECTURE.md#依赖方向)为准。
- Python src layout；uv workspace 管理实际存在的包。Ruff、Pyright strict。公开函数及业务函数有明确参数和返回类型；例外必须记录原因。
- 每个模块按复杂度使用 api/application/domain/infrastructure，避免为了 CRUD 机械造层。API 层只做认证入口、校验、调用应用服务和响应映射；应用服务负责业务用例与事务边界。
- SQLAlchemy 实体和 Pydantic DTO 分离；禁止直接序列化 ORM 作为长期公开契约。统一依赖注入、错误处理、分页、日志、配置。
- 配置通过 Pydantic Settings 集中加载，环境启动校验；禁止业务代码随意读取环境变量、硬编码密钥。动态业务配置单独管理。
- HTTPX Client/AsyncClient 生命周期集中管理，明确连接与读取超时、资源关闭、证书验证；按幂等性决定重试，日志脱敏。第三方 SDK 的内部依赖不强制替换。

## API 契约（建议实现基线）
- 业务路由 `/api/v1/...`；系统探针 `/health/live`、`/health/ready`；OpenAPI 导出用于生成前端类型。
- 成功响应使用具体类型，列表 `{items,total,limit,offset}`；不强制包裹所有响应。错误统一为稳定 `code`、安全 `message`、`request_id`，可选字段级 `details`；HTTP 状态码真实表达错误。
- 统一 401/403/404/409/422/429/5xx 语义；资源访问须在服务端授权。禁止向客户端返回堆栈、SQL 或密钥。
- API 变更同步更新契约和前端生成类型，CI 检测漂移。

## 日志与运行
structlog + logging；开发可读、生产 JSON，绑定 request_id、trace_id（存在时）、project_id（存在时）、task_id（存在时）。业务日志与审计、任务输出分离。禁止 print 记录业务日志；不得记录密码、Token、认证头或默认完整请求体。Uvicorn 开发热重载、生产关闭。健康检查不得泄露连接串或内部异常。

## 基础服务最小闭环
identity：初始化管理员、登录/退出、会话、用户/角色、权限与审计；system：健康检查和基本系统信息；tasks：安全的演示任务、状态查询、取消/重试、超时与权限。项目管理仅在基础验收后设计。

## API 标识

按[全局 ID 规范](12-ID-STANDARD.md)以新增字段 `business_number` 暴露业务编号。资源路径、关联字段和授权继续使用完整技术主键。

模块公开入口、数据所有权和接入检查以[后端模块规范](13-BACKEND-MODULES.md)为准。
