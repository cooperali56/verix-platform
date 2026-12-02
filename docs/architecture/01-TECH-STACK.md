# 01 · 技术选型基线

技术方向见已接受的 [ADR-0001](../adr/0001-platform-baseline.md)。P0 为基础必需，P1 为基础能力按需完善，P2 为业务阶段候选。依赖在实际使用批次引入。

## 后端
| 类别 | 选型 | 阶段 |
|---|---|---|
| 语言 / Web / ASGI | Python / FastAPI / Uvicorn | P0 |
| ORM / 校验 / 迁移 | SQLAlchemy 2.x / Pydantic 2.x / Alembic | P0 |
| HTTP / 配置 | HTTPX / Pydantic Settings 2.x | P0 |
| 认证与授权 | Authlib / PyJWT / pwdlib + Argon2id / RBAC | P0–P1 |
| 日志 | structlog + 标准 logging | P0 |
| 环境与依赖 | uv、uv.lock、.python-version | P0 |
| 检查 | Ruff、Pyright strict、Import Linter | P0 |
| 测试 | Pytest、pytest-asyncio、pytest-cov、pytest-mock；pytest-xdist、Testcontainers、factory_boy、Hypothesis 按需 | P0–P1 |
| 提交与安全 | pre-commit、Conventional Commits、pip-audit、Gitleaks | P0 |
| 脚手架 | 自建企业级模块化单体 | P0 |

## 前端
| 类别 | 选型 | 阶段 |
|---|---|---|
| 核心 | React、TypeScript strict、Vite | P0 |
| UI | shadcn/ui、Tailwind CSS 4.x、CSS Variables、Design Tokens | P0 |
| 国际化 | i18next、react-i18next、Intl | P0 |
| 路由 / 状态 | TanStack Router、Zustand、TanStack Query | P0 |
| HTTP / 契约 | Axios、openapi-typescript | P0 |
| 表格 / 虚拟化 | TanStack Table、TanStack Virtual | P1 |
| 表单 / 校验 | React Hook Form、Zod | P0–P1 |
| 图标 / 动效 | lucide-react、Motion + CSS | P0–P1 |
| 图表 / 编辑器 | Apache ECharts、Monaco Editor + @monaco-editor/react | P2 |
| 工作流 | React Flow（@xyflow/react） | P2 |
| 富文本 | Tiptap、react-markdown、remark-gfm、rehype-sanitize | P2 |
| 工作台 | react-resizable-panels、自建 Workspace Tabs | P1 |
| 搜索 / 快捷键 | cmdk、react-hotkeys-hook | P1 |
| 组件文档 | Storybook + Design System | P0–P1 |
| 环境 | Node.js LTS、pnpm、pnpm-lock.yaml | P0 |
| 检查 | ESLint、Prettier、typescript-eslint、react-hooks、jsx-a11y、boundaries；Tailwind 插件兼容后引入 | P0 |
| 测试 | Vitest、React Testing Library、MSW、Playwright、axe-core、Vitest Coverage | P0–P1 |
| 脚手架 | 自建 Feature-based 强约束工程 | P0 |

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
