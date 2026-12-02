# ADR-0005 · 模块边界与显式组装

状态：Proposed。2026-12-01 实施，等待维护者验收。

## 上下文

VERIX Foundation 已有 identity、audit、system 和 tasks 四个领域模块。现有模块共享 PostgreSQL 事务，独立 Worker 执行任务。主要缺口是跨模块接口缺乏明确入口、API 组装缺少依赖校验，以及 Import Linter 只覆盖顶层分层和部分 system 代码。P055-01 复用现有模块，保留 HTTP 和数据库契约。

## 决策

应用组装层显式声明 `ModuleManifest`，注册模块标识、直接依赖、HTTP 路由和权限归属。使用标准库拓扑排序校验依赖并组装，启动时拒绝重复模块、重复权限、缺失依赖及环。权限目录仍由 RBAC 校验和迁移管理，组装时核对声明与目录一致。

跨模块调用使用类型化进程内接口。`contracts.py` 提供稳定值与协议，`public.py` 提供用例入口。公开接口仅使用业务值、标识、DTO 或明确的事务载体，ORM 实体和 Repository 归数据拥有方。现有审计和维护入口接收调用方事务，以维持提交和回滚一致性。模块依赖由组合根注入，运行时资源仅在本次应用实例存放。

## 参考实践与取舍

| 实践 | VERIX 取舍 |
| --- | --- |
| Shopify 模块化单体与 Packwerk 复盘 | 采用可执行的依赖与隐私边界。以实际跨模块写入和引用为整改目标，内部简单 CRUD 保持紧凑 |
| Spring Modulith | 采用显式依赖、公开接口及无环验证。通过标准库和现有 Import Linter 实现当前范围 |
| Microsoft 领域分析 | 采用按领域和数据所有权划分模块。保留 identity 的账号、认证、RBAC 内聚关系 |
| FastAPI 大型应用组织 | 采用 APIRouter 和组合根装配 HTTP。把 HTTP 路由与模块间调用接口分别维护 |
| Import Linter | 采用已安装 2.17 的 layers、protected、forbidden 契约，使用临时源码树验证违规拦截 |

暂缓跨模块事件分发和集中任务、配置钩子的实际接入。后续按真实用例扩展清单字段并绑定本域注册器。拒绝动态插件加载和模块间 HTTP，两者会给单进程部署增加加载、网络和版本管理成本。

## 影响与验证

模块拥有方维护公开接口和数据库写入路径。现有 worker 适配器继续作为组合入口调用 tasks 的执行代码。Alembic、引导和任务装配仍能按职责访问内部实现。共享 Session 作为现存事务边界保留，后续若需隔离持久层，可在真实用例中引入更窄的事务端口。

以架构门禁、受控违规测试、OpenAPI 语义比较、迁移漂移检查和历史集成验证。元数据与迁移文件保持原契约。回退可以恢复此前镜像。

[Shopify 模块化单体](https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity) · [Packwerk 复盘](https://shopify.engineering/a-packwerk-retrospective) · [Spring Modulith 基础](https://docs.spring.io/spring-modulith/reference/fundamentals.html) · [Spring Modulith 验证](https://docs.spring.io/spring-modulith/reference/verification.html) · [Microsoft DDD](https://learn.microsoft.com/azure/architecture/microservices/model/domain-analysis) · [FastAPI APIRouter](https://fastapi.tiangolo.com/tutorial/bigger-applications/) · [Import Linter 契约](https://import-linter.readthedocs.io/en/stable/contract_types/)
