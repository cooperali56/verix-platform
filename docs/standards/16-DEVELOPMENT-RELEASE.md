# 16 · 开发与版本发布规范

## 分支策略

- `main`：已验收的稳定源码基线。
- `dev`：日常开发集成分支。
- `feat/*` / `fix/*`：独立功能、重构或修复分支，开发与自测完成后合入 `dev` 或按需发布。
- 未经明确授权，不推送远程分支、不修改分支保护规则、不晋升常驻环境。

## Git 提交

提交标题采用 Conventional Commits 格式：`type(scope): 简体中文描述`。

- `type` 使用 `feat`、`fix`、`docs`、`refactor`、`test`、`chore` 等标准英文类型，`scope` 可省略。
- 标题描述与正文使用简体中文，模块名、代码标识符和必要技术术语可保留原文。
- 示例：`fix(api): 修复请求超时处理`、`docs: 轻量化开发与质量门禁流程`。

## 本地开发环境

唯一常驻开发栈为 `verix-dev`（使用 `.env.dev`，入口 `http://127.0.0.1:8080`，仅绑定回环地址）：

```sh
make dev-up        # 启动开发栈（Vite HMR + 同源 API 代理 + Uvicorn 热重载）
make dev-migrate   # 显式执行数据库迁移
make dev-admin     # 空库时初始化管理员
```

- 修改 Worker / Beat 代码后：`make dev-restart SERVICES='worker beat'`。
- 修改依赖锁文件、Dockerfile 或容器配置后：重新执行 `make dev-up` 构建。
- 排查与启停：`make dev-status`、`make dev-logs`、`make dev-down`（保留命名卷）。

## 版本发布与回滚

- **隔离演练**：发布前在 detached Git worktree 与独立 Compose 项目中执行重门禁（`make ci`、迁移、核心链路与备份恢复演练），运维细节遵循 [Foundation 手册](../foundation-local.md)。
- **晋升步骤**（获维护者授权后）：记录当前运行镜像 ID 与回滚标签 → 执行备份并校验归档可读 → 按授权范围更新镜像与迁移 → 确认服务健康与关键数据 → 清理临时验收资源。
- **回滚原则**：仅变更网关或无不兼容迁移时可直接切回旧镜像；涉及不兼容数据库迁移时保留现场，用已验证备份在独立环境恢复并验证后再切回（切回前需确认备份点后新增数据的处理方式）。
