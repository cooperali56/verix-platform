# ADR-0011 · 开发栈与发布工作区隔离

状态：Proposed。日期：2026-12-02。

## 背景

稳定入口需要持续服务，日常开发需要快速更新源码并独立执行迁移。仓库历史与运行镜像需要独立追踪。

## 决策

原目录使用 dev。发布和升级演练使用固定提交的独立 worktree 及独立 Compose 项目。本机仅常驻一个热重载开发栈，绑定回环 8080。固定镜像用于临时发布验收。开发使用源码绑定挂载、Vite HMR、Uvicorn 与 WatchFiles 轮询及显式重启 Celery 进程。

## 后果与备选

绑定挂载复用当前 Vite 配置，容器启动后即可编辑源码。轮询需要宿主资源，后台服务更新需要重启。Compose Watch 支持同步、重启与重建，待挂载性能或项目规模成为限制时可重新评估。深入部署流程见 [开发与版本发布规范](../standards/16-DEVELOPMENT-RELEASE.md)。

参考 [Compose Watch](https://docs.docker.com/compose/how-tos/file-watch/)、[Git Worktree](https://git-scm.com/docs/git-worktree)、[Vite](https://vite.dev/config/server-options)、[Uvicorn](https://www.uvicorn.org/settings/) 与 [Celery](https://docs.celeryq.dev/en/stable/userguide/workers.html)。
