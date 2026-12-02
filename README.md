# VERIX

工程名称为 `verix-platform`。VERIX 面向中小团队，由多种 AI 编程工具协同维护。当前建设基础平台，首个业务模块在基础验收和授权后设计。

新会话从 [START-HERE](START-HERE.md) 开始。了解当前进度请查看 [PROJECT_STATUS](PROJECT_STATUS.md) 和 [TASKS](TASKS.md)。

## V0.1 Foundation 本地平台

先启动 Docker Desktop 或本地 Docker Engine。在仓库根目录运行：

```sh
make app-up
make app-admin-init USERNAME=operator
```

统一入口为 [http://127.0.0.1:8080/](http://127.0.0.1:8080/)。启动时生成私有配置、创建数据卷并迁移空库，管理员密码在终端交互设置。长期运行、升级、备份、恢复和故障排查见[本地运维手册](docs/foundation-local.md)。当前验收结果见 [P05-07](docs/progress/p05-07.md)。

## 规范索引

| 范围 | 权威来源 |
|---|---|
| 任务执行与 AI 协作 | [AGENTS](AGENTS.md)、[AI 协作规范](docs/standards/09-AI-DEVELOPMENT.md) |
| 核心选型、模块边界 | [技术栈](docs/architecture/01-TECH-STACK.md)、[工程架构](docs/architecture/02-ARCHITECTURE.md)、[ADR 索引](docs/adr/README.md) |
| 前后端工程 | [后端规范](docs/standards/03-BACKEND-STANDARD.md)、[前端规范](docs/standards/04-FRONTEND-STANDARD.md) |
| 平台导航与项目上下文 | [导航与项目上下文规范](docs/standards/15-NAVIGATION-AND-PROJECT-CONTEXT.md) |
| 公共组件与 UI/UX | [设计系统](docs/design/05-UI-DESIGN-SYSTEM.md)、[组件目录](docs/design/COMPONENTS.md)、[页面模式](docs/design/PAGE-PATTERNS.md)、[开发与验收清单](docs/design/UI-DELIVERY-CHECKLIST.md) |
| 双主题与交互 | [设计入口](DESIGN.md)、[UI / UX 设计系统](docs/design/05-UI-DESIGN-SYSTEM.md) |
| 数据、消息与安全 | [数据与任务规范](docs/standards/06-DATABASE-STANDARD.md)、[安全规范](docs/standards/07-SECURITY-STANDARD.md) |
| 验收与进度 | [质量门禁](docs/standards/08-TESTING-STANDARD.md)、[实施计划](docs/progress/10-IMPLEMENTATION-PLAN.md)、[验收标准](docs/progress/11-ACCEPTANCE-CRITERIA.md)、[路线图](ROADMAP.md)、[变更记录](CHANGELOG.md) |

## P04-01 根工程初始化

根工程使用 Python 3.12.16、uv 0.13.10、Node.js 26.13.1 LTS 和 pnpm 11.1.3。macOS 缺少 Git 或 Make 时，运行 `xcode-select --install` 安装命令行工具。

在仓库根目录运行 `nvm install && nvm use`，由 `.nvmrc` 选择 Node.js。需要安装 nvm 时参见其官方文档，也可将 Node.js 官方二进制解压到用户目录，并在当前终端把其 `bin` 加入 `PATH`。 [nvm 安装文档](https://github.com/nvm-sh/nvm#installing-and-updating) · [Node.js LTS 发布页](https://nodejs.org/en/blog/release/v26.13.1)

缺少指定版本的 uv 或 Python 时，可安装到独立用户目录。以下环境变量只在当前终端生效。 [uv 0.13.10 发布页](https://github.com/astral-sh/uv/releases/tag/0.13.10)

```sh
export PATH="$HOME/.local/verix-tools/bin:$PATH"
export UV_PYTHON_INSTALL_DIR="$HOME/.local/verix-tools/python"
curl -LsSf https://astral.sh/uv/0.13.10/install.sh | env UV_UNMANAGED_INSTALL="$HOME/.local/verix-tools/bin" sh
uv python install --no-bin "$(cat .python-version)"
```

若当前终端缺少 pnpm 11.1.3，先切换到项目要求的 Node.js，再运行 `npm install --global --prefix "$HOME/.local/verix-tools" pnpm@11.1.3`，并确保该目录的 `bin` 在 `PATH` 中。 [pnpm 安装文档](https://pnpm.io/installation)

- `make help` 列出可用命令。运行 `make init` 按 `uv.lock` 和 `pnpm-lock.yaml` 安装前后端工作区依赖，并在缺少 `.env` 时从模板创建。
- `make doctor` 检查工具、Compose 配置、Docker Engine 和服务健康。根工程初始化无需运行 Docker Engine。macOS 缺少 Compose 时安装 Docker Desktop，已有 Docker Desktop 时可启动应用后运行 `docker info`。 [Docker Desktop 安装文档](https://docs.docker.com/desktop/setup/install/mac-install/)
- 主动变更依赖后，分别用 `uv lock` 和 `pnpm install --lockfile-only` 重生成对应锁文件，再用 `make init` 验证。批次记录见 [P04-01 验证记录](docs/progress/p04-01.md)。

## P04-03 本地基础设施

启动 Docker 并确认 `docker info` 可连接当前 Engine。通过 `make init` 或 `cp -n .env.example .env` 准备本地配置，仅供开发。运行 `chmod 600 .env` 限制文件权限，再为 PostgreSQL、Redis 和 RabbitMQ 分别生成密码，例如各运行一次 `openssl rand -hex 24`。将密码填入 `.env` 对应字段，替换早期模板中的 `replace-me`。

```sh
make dev
make doctor
python3 scripts/infra-config.py logs .env
make stop
```

- `make dev` 后台启动三个服务并等待全部健康。启动前可用 `docker compose --env-file .env config --quiet` 校验 Compose 配置。
- `make doctor` 同时检查 P04-01 工具链和基础设施。任一服务未健康时返回非零。 `scripts/infra-config.py logs` 展示开发依赖日志，并遮蔽三个配置密码。凭据校验与日志遮蔽使用宿主机 Python 3 标准库。
- `make stop` 保留容器与命名卷。再次运行 `make dev` 恢复服务。PostgreSQL 与 RabbitMQ 的初始凭据只在空卷时生效，已有卷的账户变更需在服务内执行。
- 三个服务仅接入 Compose 私有网络。可通过 `docker compose exec` 使用容器内的客户端。容器间连接使用 `postgres:5432`、`redis:6379`、`rabbitmq:5672`。

需要使用替代配置时，在各 Make 命令中传入 `ENV_FILE=/path/to/local.env`。镜像与验证结果见 [P04-03 验证记录](docs/progress/p04-03.md)。

## P04-04 本地后端

先按 P05-01 配置认证签名密钥和同源入口，再执行以下命令。后端通过开发 Compose 层加入原有项目，使用内部服务名连接依赖，仅向宿主机回环地址发布 HTTP 端口。可在 `.env` 中设置 `VERIX_BACKEND_PORT` 调整宿主机端口。

```sh
make backend-dev
make migrate
make backend-migration-check
curl -fsS http://127.0.0.1:8000/health/live
curl -fsS http://127.0.0.1:8000/health/ready
make backend-openapi > /tmp/verix-openapi.json
```

- `make backend-stop` 停止 API，`make stop` 停止基础设施，均保留数据卷。
- `make init` 安装 uv 工作区锁定依赖。 `make check`、`make test` 和 `make format` 覆盖前后端，`make backend-build` 单独构建后端镜像。
- `/health/live` 仅检查进程是否可响应，`/health/ready` 对三项依赖执行限时探测，任何一项不可用时返回 503。应用启动不自动迁移数据库。
- `VERIX_ENV=production` 时关闭 HTTP 上的 OpenAPI 与交互文档，内部导出仍可用。开发 Compose 配置用于本机验证。
- 新模块可运行 `python3 scripts/new-backend-module.py <snake_case_name>` 生成四层模板。组合入口负责注入用例和路由，新增模块应加入 Import Linter 边界。应用用例通过 Session 的 `begin()` 管理事务。

实现决策与运行证据见 [P04-04 验证记录](docs/progress/p04-04.md)。

## P04-05 本地前端

运行 `make init` 后，使用以下命令启动和检查前端工作区。

```sh
pnpm --filter @verix/frontend dev
pnpm --filter @verix/frontend check
pnpm --filter @verix/frontend test
pnpm --filter @verix/frontend build
pnpm --filter @verix/frontend storybook
pnpm --filter @verix/frontend storybook:build
pnpm --filter @verix/frontend exec playwright install chromium
pnpm --filter @verix/frontend test:e2e
```

Vite 默认监听 `127.0.0.1:5173`，Storybook 监听 `127.0.0.1:6006`。工作台提供概览、组件和设置三个页面。顶部可切换主题和语言，Ctrl/⌘+K 打开命令面板。设置页可调整信息密度。默认语言为简体中文，默认密度随窗口调整。Copilot 面板显示连接状态，服务接入待后续批次。

前端公开环境变量见 [前端模板](apps/frontend/.env.example)。刷新 API 类型时使用 `make api-generate`。本批次的运行截图与检查结果见 [P04-05 验证记录](docs/progress/p04-05.md)。

## P04-06 前后端集成

按前文准备本地 `.env` 后，运行 `make app-dev` 后台启动 Vite、FastAPI 及三项依赖，在 [本地工作台](http://127.0.0.1:5173/) 查看概览页的系统健康状态。运行 `make app-dev-stop` 停止整套开发服务并保留数据卷。Vite 容器监听前端源文件，修改依赖或 Vite 配置后重跑 `make app-dev` 重建。需要在宿主机直接运行 Vite 时，使用 `make backend-dev` 和 `pnpm --filter @verix/frontend dev`。后端端口改动时，在前端本地环境设置 `VERIX_API_PROXY_TARGET`。

在开发栈停止后，将 `VERIX_AUTH_ORIGIN` 设为 Nginx 的公开入口（默认 `http://127.0.0.1:8081`），再运行 `make gateway-start` 启动 Nginx 与生产构建，在 [开发 Nginx 入口](http://127.0.0.1:8081/) 验收。运行 `make gateway-stop` 停止该模式。两种开发模式共享默认开发项目。Foundation 使用独立 Compose 项目、凭据、网络和命名卷。

`make api-generate` 根据后端实际导出的 OpenAPI 重生 TypeScript，`make api-check` 比对生成结果并在漂移时返回非零。后端代码改动后先用 `make backend-build` 更新后端镜像。两条契约命令可在服务停止时执行，仍需有效的 Compose 环境配置。完整验证见 [P04-06 记录](docs/progress/p04-06.md)。

## P05-01 本地登录

在权限为 600 的 `.env` 中设置 `VERIX_AUTH_SIGNING_KEY` 和 `VERIX_AUTH_ORIGIN`。用 `openssl rand -hex 32` 生成专用签名密钥。同源入口要与浏览器地址完全匹配，例如 Vite 的 `http://127.0.0.1:5173` 或开发 Nginx 的 `http://127.0.0.1:8081`。切换入口后重启后端。

```sh
make app-dev
make migrate
make admin-init USERNAME=operator
```

初始化命令在终端隐藏输入并要求确认密码。首个管理员建成后，重复运行会拒绝创建新管理员。打开配置的入口，登录并进入工作台。生产配置要求 HTTPS。认证流程、安全决策与验证记录见 [P05-01](docs/progress/p05-01.md)。

## P04-07 工程质量门禁

以锁定工具链运行 `uv sync --locked --all-packages --group quality` 和 `pnpm install --frozen-lockfile`。运行 `sh scripts/quality/install-tools.sh "$PWD/artifacts/tools"` 安装校验过的 Gitleaks、Trivy 与 actionlint，把该目录加入 PATH。运行 `pnpm --filter @verix/frontend exec playwright install chromium firefox webkit` 准备浏览器。

`make hooks` 安装本地提交检查。`make check`、`make test` 和 `make build` 覆盖前后端，`make ci` 使用独立 Compose 项目执行综合门禁，报告输出到 `artifacts/`。需要并行运行独立任务时可设置 `VERIX_CI_PORT`。视觉候选生成、现有阻塞及 CI 必需检查名称见 [P04-07 验证记录](docs/progress/p04-07.md)。

## 文档状态

生产数据库连接预算、令牌存储、正式部署端口、CI 实现和精确色值仍需相应批次验证。依赖版本在引入时核验官方支持、许可证及互操作性。决策与冲突处理见 [AI 协作规范](docs/standards/09-AI-DEVELOPMENT.md)。
