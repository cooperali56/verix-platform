# 开发与版本发布规范

日常 Vibe Coding 在原项目目录的 `dev` 分支进行。 `main` 保存已验收源码，独立工作可从 dev 建立 `feature/*`。基线标签记录源码身份。发布时从候选提交建立 detached Git Worktree，记录提交 SHA、镜像 ID、架构、迁移版本和验收日志。未经授权不得推动远程分支或晋升常驻版本。

## Git 提交

提交标题采用 Conventional Commits 格式 `type(scope): 简体中文描述`。`type` 使用 `feat`、`fix`、`docs` 等标准英文类型，`scope` 可省略。标题描述及正文使用简体中文，模块名、代码标识符和必要的技术术语可保留原文。

示例为 `fix(api): 修复请求超时处理` 和 `docs: 更新 Git 提交规范`。

## 开发环境

在仓库根目录执行 `make dev-up`，随后显式执行 `make dev-migrate`，需要登录时执行 `make dev-admin`。入口为 http://127.0.0.1:8080。Vite 提供 HMR 和同源 API 代理，后端由 Uvicorn 监听源码。修改 Worker 或 Beat 代码后执行 `make dev-restart SERVICES='worker beat'`。修改锁文件、Dockerfile 或容器内配置后重新执行 `make dev-up` 构建。用 `make dev-status` 和 `make dev-logs` 排查。 `make dev-down` 保留命名卷。

开发栈使用 verix-dev 项目和独立生成的 .env.dev。仅发布回环地址上的 Vite 端口。发布镜像从指定源码工作区构建，临时发布环境使用固定镜像。

## 版本发布与回滚

从候选工作区运行完整 CI 并记录严格扫描结果，使用独立 Compose 项目验证镜像、迁移、历史功能及备份恢复。运维步骤遵循 [Foundation 手册](../foundation-local.md)。获晋升授权后，先记录旧镜像 ID、保留回滚标签，运行备份并验证归档可读，再按授权范围更新镜像及迁移。确认健康状态和关键数据后记录实际运行版本。

只变更网关时可切回原网关镜像。涉及不兼容迁移时，保留原环境现场，以已验证备份在独立项目恢复旧数据库，再用旧版镜像验证。恢复会丢失备份点之后的写入，切回前须确认这段数据的处理。严格安全门禁失败的验收镜像不得标记为生产就绪。

P055-07A 起常驻 Compose 项目只有 verix-dev。原 Foundation 数据已恢复到开发 PostgreSQL 中的 verix_history，切换前的备份和旧数据卷保留用于恢复。开发环境使用 dev 系列命令。旧 Foundation 命令仍使用固定项目名和 8080。发布演练通过显式 Compose 项目与临时端口执行，日常操作使用 dev 系列命令。
