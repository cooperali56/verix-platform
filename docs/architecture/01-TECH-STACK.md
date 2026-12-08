# 01 · 技术选型基线

技术方向见已接受的 [ADR-0001](../adr/0001-platform-baseline.md)。P0 为基础必需，P1 为基础能力按需完善，P2 为业务阶段候选。依赖在实际使用批次引入。

## 后端
| 类别 | 选型 | 阶段 |
|---|---|---|
| 语言 / Web / ASGI | Python / FastAPI / Uvicorn | P0 |
| ORM / 校验 / 迁移 | SQLAlchemy 2.x / Pydantic 2.x / Alembic | P0 |
| HTTP / 配置 | HTTPX / Pydantic Settings 2.x | P0 |
| 认证与授权 | PyJWT / pwdlib + Argon2id / RBAC（未引入 Authlib） | P0–P1 |
| 日志 | structlog + 标准 logging | P0 |
| 环境与依赖 | uv、uv.lock、.python-version | P0 |
| 检查 | Ruff、Pyright strict、Import Linter | P0 |
| 测试 | 已引入：Pytest、pytest-asyncio、pytest-cov；未引入：pytest-mock、pytest-xdist、Testcontainers、factory_boy、Hypothesis（按需候选） | P0–P1 |
| 提交与安全 | pre-commit、Conventional Commits、pip-audit、Gitleaks | P0 |
| 脚手架 | 自建企业级模块化单体 | P0 |

## 前端（当前实际实现）

> 本节按 `apps/frontend/package.json`、`vite.config.ts`、`src/app` 与当前源码核对。未安装的候选框架不得写成已完成选型。

| 类别 | 实际实现 | 阶段 |
|---|---|---|
| 核心 | React 19.3.1、TypeScript 5.9.3 strict、Vite 8.4.0 | 已实现 |
| UI / 样式 | CSS Modules（55 个）+ 全局 CSS + CSS Variables；ORBIT Design Tokens；**未使用 Tailwind/shadcn** | 已实现 |
| 国际化 | 当前简体中文文案；**未引入 i18next/react-i18next**；时间使用原生 `Intl.DateTimeFormat` | 现状 |
| 路由 | React Router DOM 7.18.7，`createBrowserRouter` | 已实现 |
| 状态 | React Context + `useSyncExternalStore` + 页面局部状态；**未引入 Zustand/TanStack Query** | 已实现 |
| HTTP / 契约 | 原生 `fetch` 封装（`apiClient`）+ `openapi-typescript` 生成类型；**未使用 Axios** | 已实现 |
| 表格 / 虚拟化 | 自建 `DataTable`/`Pagination`；未引入 TanStack Table/Virtual | 现状 |
| 表单 / 校验 | 受控组件 + 页面级校验；未引入 React Hook Form/Zod | 现状 |
| 图标 / 动效 | lucide-react + CSS transitions/animations；未引入 Motion | 已实现 |
| 图表 / 编辑器 | 仅首页自绘 SVG 趋势图；无 ECharts/Monaco | 现状 |
| 工作台 | AppShell + 页面私有局部导航；ModuleTabs/ModuleLayout 已登记但生产未使用 | 现状（07.3 决策） |
| 搜索 / 快捷键 | 自建 CommandPalette + 页面级 document keydown；未引入 cmdk/react-hotkeys-hook | 现状 |
| 组件文档 | 自建 Design Playground + 组件注册；**当前无 Storybook** | 现状 |
| 环境 | Node.js 26.13.1（`.nvmrc`）、pnpm 11.1.3、`pnpm-lock.yaml` | 已锁定 |
| 检查 | ESLint、Prettier、typescript-eslint、react-hooks；无 jsx-a11y/boundaries 插件 | 已实现 |
| 测试 | Vitest 5.1.2、React Testing Library、Playwright 1.64.0、axe-core、Vitest Coverage；**未使用 MSW** | 已实现 |
| 脚手架 | 自建 Feature-based 前端结构 | 已实现 |

未引入但保留为后续候选：Tailwind/shadcn、i18next、TanStack Router/Query、Zustand、Axios、TanStack Table/Virtual、React Hook Form/Zod、Motion、ECharts/Monaco、React Flow、Tiptap、react-resizable-panels、cmdk/react-hotkeys-hook、Storybook、MSW。引入前须按依赖规范评估并人工批准。

## 数据与异步
| 类别 | 选型 | 阶段 |
|---|---|---|
| 数据库 / 驱动 / 连接池 | PostgreSQL 18、psycopg 3、SQLAlchemy Pool | P0 |
| 缓存 / 消息 | Redis、RabbitMQ | P0 |
| 执行 / 调度 | Celery、Celery Beat、Celery Canvas（简单编排） | P0–P1 |
| 状态 | PostgreSQL 权威记录；Redis 临时状态 | P0–P1 |
| 实时通信 | SSE；WebSocket 按需 | P1 |
| 对象存储 | S3 协议、SeaweedFS、boto3 | P2 |
| 检索 | PostgreSQL FTS、pgvector | P2 |
| 备份 | pgBackRest（正式部署） | P2 |
| 持久化复杂工作流 | Temporal（后续评估，未正式引入） | P2 |

## 工程与部署
Monorepo、Docker Compose、Nginx、Git、Make、GitHub/GitHub Actions（暂定）、OpenAPI。正式部署前补充备份恢复、密钥管理、监控及容量规划；Prometheus/Grafana、OpenTelemetry、Loki 等仍为待确认候选，不属于当前硬性依赖。

## 版本状态

- 根工程的 Python、uv、Node.js LTS 和 pnpm 已锁定，版本来源与验证记录见 [P04-01](../progress/p04-01.md)。
- PostgreSQL、Redis 和 RabbitMQ 的开发镜像身份由 [Compose](../../compose.yaml) 锁定，验证见 [P04-03](../progress/p04-03.md)。
- 后端脚手架版本由 [verix 的包声明](../../apps/backend/pyproject.toml)和 [uv 锁文件](../../uv.lock)固定。API 会话模式见 [ADR-0002](../adr/0002-async-postgres.md)。后续阶段按需引入依赖。
- 主机操作系统、CI 托管、生产拓扑、网络安全策略与容量目标。
- AI 引擎、模型网关、RAG、测试执行引擎、复杂工作流。此前讨论的 Pydantic AI、LiteLLM、Langfuse、Playwright Python 等仅为候选；平台自身前端 E2E 的 Playwright 已确认。

依赖变更须提交理由、兼容性测试和锁文件差异；涉及核心依赖升级须人工批准。
