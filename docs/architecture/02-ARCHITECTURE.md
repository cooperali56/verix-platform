# 02 · 工程架构

## 决策
VERIX 采用模块化单体与独立 Worker，在 `verix-platform` Monorepo 内保持前后端分离。业务控制、任务执行和基础设施相互解耦。当前不拆微服务，不开发通用插件市场或 AI 引擎。决策依据见 [ADR-0001](../adr/0001-platform-baseline.md)。

```mermaid
flowchart TD
  U[浏览器] --> N[Nginx]
  N --> W[React 工作台]
  N --> A[FastAPI API / SSE]
  W --> A
  A --> PG[(PostgreSQL)]
  A --> R[(Redis)]
  A --> MQ[RabbitMQ]
  B[Celery Beat] --> MQ
  MQ --> CW[Celery Worker]
  CW --> PG
  CW --> R
```

开发环境可以使用 Vite 热更新代理；生产环境由 Nginx 提供静态资源与 API 转发。Worker 独立进程/容器，不在 Web 请求内运行重任务。

## 根目录（目标结构，不提前创建空模块）
```text
verix-platform/
├── apps/
│   ├── backend/
│   └── frontend/
├── packages/                 # 实际复用需求出现后再创建独立包
├── infra/                    # Dockerfiles、Nginx、部署配置
├── scripts/                  # generators、checks
├── tests/                    # 跨服务集成 / E2E 编排
├── docs/
│   ├── architecture/
│   ├── adr/
│   ├── standards/
│   ├── design/
│   ├── requirements/
│   └── progress/
├── .github/workflows/
├── .cursor/rules/
├── AGENTS.md
├── CLAUDE.md
├── DESIGN.md
├── PROJECT_STATUS.md
├── ROADMAP.md
├── TASKS.md
├── CHANGELOG.md
├── Makefile
├── compose.yaml
├── pyproject.toml
├── uv.lock
├── .python-version
├── .nvmrc
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

后端目标包路径为 `apps/backend/src/verix/`，包含 core、infrastructure、shared、modules、workers 和 main.py。迁移与测试放在 backend 下。基础模块包括 identity（用户、角色与权限）、system（健康与配置）、audit（审计）和 tasks（异步任务）。projects 等业务在基础验收后引入。

前端 `apps/frontend/` 按 [Frontend 2.0 执行包](../frontend-v2/README.md) 重建。Phase 00 已删除 Frontend 1.0 的页面、路由、布局、组件、样式、Storybook、E2E 与视觉基线；Phase 01 建立 `app/`、`design-system/`、`modules/auth/`、`pages/`、`shared/`，以及 React Router 路由、Fetch API 客户端、认证状态、访问守卫、Error Boundary、Playground 和 Vitest/Playwright/视觉门禁；Phase 02 增加 `layouts/auth-layout/`、真实登录页、受保护认证占位和内部重定向防护；Phase 03 增加 `layouts/app-shell/`、`modules/home/`、页面级公共组件、权限导航配置与个人工作台首页。设计系统与路由决策见 [ADR-0012](../adr/0012-frontend-v2-foundation.md)。

## 依赖方向
后端 API → application → domain；infrastructure 实现 application/domain 定义的端口，组合根注入具体依赖。domain 不依赖 FastAPI、ORM、队列；简单 CRUD 允许简化分层，但事务与授权不可绕过。跨模块仅调用公开服务或契约，不直接操作其他模块的私有 ORM/repository。禁止循环依赖。shared 仅放稳定通用能力，不成为业务杂物目录。

前端采用应用层组装、模块公开入口依赖的方向。当前 `design-system` 不依赖页面或业务模块，`shared` 提供 API 与通用工具，`modules/auth` 提供会话与守卫，`modules/home` 提供首页数据与展示；新增业务模块前先按[前端工程规范](../standards/04-FRONTEND-STANDARD.md)与 ADR-0012 确认边界。

## 规范位置

[README 的规范索引](../../README.md#规范索引)列出当前规范、ADR 和进度记录的实际路径。移动文档时同步更新相对引用，保留单一副本。

## 架构演进触发条件
只有当独立扩容、资源隔离、团队边界或可靠性需求经测量证实，才考虑服务拆分；复杂持久化编排需求出现时再评估 Temporal。

后端模块以显式清单在应用组装层挂载。公开契约、数据库所有权和新增模块检查见[模块规范](../standards/13-BACKEND-MODULES.md)。实际依赖图与所有权见[P055-01](../progress/p055-01.md)。
