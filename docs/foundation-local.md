# V0.1 Foundation 本地运维

## 安装与启动

需要 Git、Make、Python 3.9+、Docker Engine 和 Docker Compose。初次构建需要访问锁定镜像及依赖仓库。启动 Docker 后，在仓库根目录运行：

```sh
make app-up
make app-admin-init USERNAME=operator
make app-status
```

唯一推荐的常驻入口为 [http://127.0.0.1:8080/](http://127.0.0.1:8080/)。管理员密码在交互终端输入。重新运行初始化会检查已有管理员。启动自动生成权限为 600 的 `.env.foundation`，初始化空库并等待服务健康。工作台静态文件构建在 Nginx 镜像内。

常驻项目为 `verix-foundation`，独立持久化 PostgreSQL、Redis 和 RabbitMQ。网关仅向回环发布，依赖通过容器网络访问。开发使用 `.env`、`make app-dev` 和 `make app-dev-stop`，默认 Vite 5173、后端 8000。开发 Nginx 验证端口为 8081，对应修改开发同源配置。已有开发库可通过受控 PostgreSQL 逻辑备份迁入，开发卷保留原样。

## 日常与升级

- `make app-status` 查看全部服务和健康状态。`make logs` 输出最近 100 行日志并遮蔽配置中的密钥值。
- `make app-stop` 优雅停止容器并保留卷。`make app-restart` 重启应用容器并检查迁移版本与服务健康。
- 更新工作区版本后执行 `make app-upgrade`。命令先构建镜像，停止应用写入，再建立升级前备份、运行迁移和启动服务。失败时保留备份，先检查迁移及日志再重试。P05-ID 迁移采用前向修复。
- 保持 Docker Desktop 随登录启动或启用宿主机 Docker 服务。运行中的服务随 Docker 重启恢复。手动停止的服务使用 `make app-up` 重新启动。

## 验收环境与版本晋升

1. **登记环境。** 为每次人工验收使用独立 Compose 项目、回环端口、配置、凭据和数据卷。记录项目名、入口、服务运行与健康状态、镜像标签和运行中的镜像 ID，以及卷的归属与挂载。固定入口 `8080` 由 `verix-foundation` 使用。
2. **验收候选。** 在隔离环境验证候选构建，提供人工可访问的入口和截图。得到人工视觉确认后更新该环境产生的候选基线，按正式比较复验，记录结果。严格安全门禁和已有风险单独记录。
3. **确认晋升范围并备份。** 获得晋升授权后，检查已验收镜像 ID、常驻运行版本、待应用迁移及本批范围。记录常驻卷、历史记录摘要与旧镜像 ID。使用 `make backup` 保存网关独立晋升前的数据库与配置，并用 `pg_restore --list` 检查转储目录。涉及已获授权的后端或数据库迁移时，使用备份优先的 `make app-upgrade`。纯网关批次且现有后端兼容时，保留旧网关回滚标签，将已验收网关镜像按 ID 标记为常驻网关镜像，并仅对 `verix-foundation` 的 `gateway` 执行 Compose `up --detach --no-deps --no-build --wait`。使用常驻配置和全部常驻 Compose 覆盖文件。待应用迁移超出授权范围时，留待所属批次。
4. **验证常驻版本。** 核对固定入口、运行镜像、健康状态、功能、常驻卷及历史数据摘要。记录验证的鉴权方式与范围。保留旧镜像及备份，直到验证通过。网关晋升失败时，恢复旧网关镜像并重新检查服务。迁移故障按备份与恢复流程处理。
5. **退役验收环境。** 常驻验证通过后，按获授权的清理范围，先确认待清理容器、卷和网络均归属验收项目。用显式项目名、原配置及相同 Compose 文件执行该项目的 `down --volumes`，清理专属凭据及镜像标签。共享镜像仍由使用它的项目保留。随后确认验收端口关闭，并再次核对常驻卷及固定入口。常驻环境的备份、数据卷和回滚镜像应保留。

## 备份与恢复

```sh
make backup
make restore BACKUP=/path/to/backups/verix-... CONFIRM=verix-foundation
```

备份位于 `backups/`，可设 `BACKUP_DIR`。备份包含 PostgreSQL 自定义格式转储、运行配置和格式清单。目录权限为 700，文件权限为 600。配置包含凭据与签名密钥，转储含应用数据，按敏感资料离线或加密保管。

只从可信备份恢复。目标需为独立、空白的 Foundation 安装，任一已有 Foundation 卷都会阻止恢复。已有配置须与备份配置一致。恢复以单事务执行，完成后用 `make app-up` 启动。备份来自较早迁移时使用 `make app-upgrade`。恢复包括配置、账号、审计、任务、调度、编号及序列。Redis 临时状态及 RabbitMQ 消息由运行服务以 PostgreSQL 持久状态重新建立。恢复到早期时间点时应核对备份之后已对外使用的业务编号。

## 故障排查

| 症状 | 检查 |
| --- | --- |
| 8080 被占用 | 用 `lsof -nP -iTCP:8080 -sTCP:LISTEN` 查看占用，保留 Foundation 固定端口 |
| 启动后端失败 | 检查 `make logs`、`.env.foundation` 权限与数据库迁移状态 |
| 数据卷存在、配置丢失 | 从受保护的配置备份找回原凭据和密钥 |
| Worker 或 Beat 不健康 | 检查 Redis 和 RabbitMQ 健康、日志及任务中心，等待恢复后验证任务状态 |
| 恢复拒绝 | 核对确认值、配置和目标卷，转到独立空白安装 |
| 主机重启后无法访问 | 启动 Docker，确认当前 Context 和 `make app-status` |

[Compose 启动依赖](https://docs.docker.com/compose/how-tos/startup-order/) · [PostgreSQL 整库恢复](https://www.postgresql.org/docs/18/app-pgrestore.html)
