# VERIX Phase 05–06 实际开发验收清单

## 1. 验收环境

- 仓库/分支：`verix-platform` / `feat/frontend-v2`
- 实现提交：由本轮交付提交承载；盘点基线 `4fd5d29`
- 前端：Vite 8 / React 19 / TypeScript 5.9
- 后端：FastAPI / PostgreSQL / Redis / RabbitMQ
- 开发入口：`http://127.0.0.1:8080`
- 账号：真实集成使用 `rbac-chromium` 超级管理员与临时用户；不记录密码
- 能力矩阵：[settings-capability-matrix.md](settings-capability-matrix.md)
- 截图：[assets/fe2-05-06](assets/fe2-05-06)
- 测试数据：独立 Compose 栈；配置修改在真实测试中恢复，栈结束清理

## 2. 能力覆盖

| ID | 检查点 | 结果 | 证据 |
|---|---|---|---|
| CAP-01 | 后端能力盘点 | **PASS** | 矩阵含真实文件位置、路径、权限、前端入口、状态与用例 |
| CAP-02 | 平台与业务边界 | **PASS** | 项目、测试业务、AI 未新增页面；矩阵 EXCLUDED |
| CAP-03 | 覆盖率 | **PASS** | 矩阵可接入 20 项全部有入口或合理归并 |
| CAP-04 | 阻塞清单 | **PASS** | 邮箱/头像/简介/通知/个人 Token/语言时区密度等明确 BLOCKED，未造假入口 |

## 3. Phase 05 个人设置

| ID | 检查点 | 结果 | 证据 |
|---|---|---|---|
| P05-01 | 用户菜单进入、刷新、返回 | **PASS** | `settings.spec` 账号菜单 → `/app/account`；无全局个人设置入口 |
| P05-02 | 当前用户资料读取 | **PASS** | `GET /identity/profile`；只显示当前账号 |
| P05-03 | 支持字段修改/取消/错误 | **PASS** | E2E 保存资料，`verix:profile-updated` 同步账号菜单；真实 `users-real` 资料写入；取消恢复输入 |
| P05-04 | 登录名/角色/状态保护 | **PASS** | 登录名只读；接口只发送 `display_name`；服务端契约 |
| P05-05 | 密码修改及错误密码 | **PASS** | UI E2E；`accounts-probe.py` 真实当前密码错误、修改及失效策略 |
| P05-06 | 界面偏好 | **PASS** | 主题写入 `verix-theme`，E2E 切换/刷新；未展示无契约字段 |
| P05-07 | 会话管理 | **PASS** | E2E 撤销其他会话；`accounts-probe.py` 真实会话撤销/跨用户 404 |
| P05-08 | 当前角色/权限 | **PASS** | `/identity/me` via AuthProvider；只读权限列表 |
| P05-09 | 其他个人能力 | **N/A** | 邮箱/头像/简介/通知/Token/语言时区密度无后端契约；不展示 |

## 4. Phase 06 系统设置

| ID | 检查点 | 结果 | 证据 |
|---|---|---|---|
| P06-01 | 系统设置导航 | **PASS** | 全局「系统设置 → 平台设置」+ 左侧分类；用户与权限三 Tab 保留 |
| P06-02 | 系统参数读取与写入 | **PASS** | E2E 修改平台名称；真实 `users-real` 修改并恢复；配置实例/版本冲突处理 |
| P06-03 | 认证及安全配置 | **PASS** | 仅真实 `login_attempts`；E2E 二次确认；服务端 409/422/403 |
| P06-04 | 审计日志 | **PASS** | `audit-probe` 真实查询/筛选/分页/详情/导出/脱敏；设置页接入 |
| P06-05 | 平台后台任务 | **PASS** | `tasks-probe` 真实取消/重试/边界；页面接入平台任务与尝试记录 |
| P06-06 | 平台调度 | **PASS** | `tasks-probe` 真实启停/间隔/版本；页面接入 |
| P06-07 | 运行状态 | **PASS** | E2E 健康/任务服务；infra/tasks probes 真实探针；未知不显示正常 |
| P06-08 | 系统信息 | **PASS** | 版本/公开默认值真实接口；不含内部秘密 |
| P06-09 | 其他平台能力 | **N/A** | 通知/存储/内部运维无管理契约；系统事件 SSE 标记 EXCLUDED |
| P06-10 | 普通用户直接 URL/API | **PASS** | E2E config:read 用户看不到审计分类且直接 URL 被拒；后端 RBAC probe |
| P06-11 | 变更审计 | **PASS** | `audit-probe`/角色与配置真实写入；配置/任务/调度变更记录 |

## 5. 公共与回归

| ID | 检查点 | 结果 | 证据 |
|---|---|---|---|
| COMMON-01 | 网络/服务失败与空数据 | **PASS** | 各页面 loading/empty/error；真实 403 页面与重试 |
| COMMON-02 | 写入防重/取消/未保存离开 | **PASS** | 保存中禁用；取消恢复；`useUnsavedChanges` 路由/关闭保护 |
| COMMON-03 | 深浅主题及颜色语义 | **PASS** | 全部截图；无硬编码颜色；86 项对比度 |
| COMMON-04 | 键盘、焦点、响应式 | **PASS** | axe（个人/系统深浅）；Drawer 焦点/Escape；现有 390px 布局 |
| COMMON-05 | 安全 | **PASS** | 服务端权限、只读配置、无秘密展示、跨用户拒绝 |
| COMMON-06 | 构建、lint、测试 | **PASS** | 见第 6 节 |
| REG-01 | 登录/退出/失效 | **PASS** | `login-real`；身份集成 probe |
| REG-02 | 首页及全局导航 | **PASS** | `home-real`、E2E、视觉基线 |
| REG-03 | 用户/角色/权限 | **PASS** | 原用户/角色/权限 E2E、RBAC probe |
| REG-04 | 测试数据与配置恢复 | **PASS** | 真实测试恢复平台名称；配置探针恢复；隔离栈清理 |

## 6. 实际命令与结果

| 命令 | 结果 |
|---|---|
| `make check` | **PASS**：ruff、pyright、ESLint、Prettier、组件 37/4、86 项对比度、旧色扫描 |
| `make test` | **PASS**：后端 33 项、前端 82 项；覆盖率 44.37% / 39.14% / 42.38% / 45.86% |
| `make test-e2e` | **PASS**：138 passed / 15 skipped（Chromium/Firefox/WebKit） |
| `make visual` | **PASS**：43 张 |
| `pnpm build` | **PASS** |
| `ci.sh integration` | **PASS**：真实登录、个人资料、配置写入/恢复、RBAC、审计、任务、项目探针，隔离栈清理 |
| 设置页 axe | **PASS**：个人/系统深/浅主题 WCAG 2 A/AA 0 violations |

## 7. 结论

- 可接入能力总数：**20**；实际接入：**20**；覆盖率：**100%**；阻塞能力：**6 类个人字段/能力 + 4 类内部/业务范围**。
- PASS：**32**；FAIL：**0**；BLOCKED：**0**（阻塞项未建页面，矩阵单列）；NOT RUN：**0**；N/A：**2**（P05-09、P06-09）。
- **Phase 05 结论：达到验收门槛，待人工验收。**
- **Phase 06 结论：达到验收门槛，待人工验收。**
- 个人设置截图：[个人资料深色](assets/fe2-05-06/settings-personal-1440-dark.png)、[个人资料浅色](assets/fe2-05-06/settings-personal-1440-light.png)、[账户安全](assets/fe2-05-06/settings-security-dark.png)、[界面偏好](assets/fe2-05-06/settings-preferences-dark.png)、[登录会话](assets/fe2-05-06/settings-sessions-dark.png)、[我的权限](assets/fe2-05-06/settings-access-dark.png)。
- 系统设置截图：[系统参数深色](assets/fe2-05-06/settings-system-1440-dark.png)、[系统参数浅色](assets/fe2-05-06/settings-system-1440-light.png)、[审计](assets/fe2-05-06/settings-audit-dark.png)、[任务](assets/fe2-05-06/settings-tasks-dark.png)、[调度](assets/fe2-05-06/settings-schedule-dark.png)、[健康](assets/fe2-05-06/settings-health-dark.png)、[系统信息](assets/fe2-05-06/settings-about-dark.png)。
- 未实现后端能力：邮件/头像/简介、通知偏好、个人 Token、个人语言/时区/密度、存储/内部运维 UI。
- 未进入：项目管理、测试资产/执行、AI 能力中心。
