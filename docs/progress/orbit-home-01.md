# ORBIT-HOME-01 · Home Workspace 实施与验收

日期：2026-12-08
页面：Page 02 / Home Workspace
范围：首页及必要公共基础能力；未修改后端、用户管理页面、项目/测试业务。

## 1. 结论

首页已按 ORBIT 3.0 Bento Workspace 重建，保留 App Shell、全局导航、权限与真实接口。原型中的 7/14 天趋势以**真实任务活动**实现（`/tasks` 最近 100 条，按最后更新时间归入本地日期，标注“任务更新/其中已完成”）；平台全事件趋势因无审计聚合 API 而不实现。运行状态、审计动态、快捷入口与命令面板均来自现有能力。

正式验收 24 项：**23 PASS、1 NOT RUN（H24 人工视觉确认）**。由于 dev 库无账号，真实登录后的首页联调与多账号切换未执行；本报告不将 fixture 结果表述为真实账号验收。

## 2. Page Brief 与能力边界

- 用户与主任务：登录用户确认自己可见的项目、任务与平台运行状态，快速进入已有管理功能；管理员额外查看运行依赖与真实审计动态。
- 页面模式：Bento Workspace；桌面约 65:35 两行，≤1100px 单列，390/320px 纵向流。
- 能力映射：[home-capability-matrix.md](home-capability-matrix.md)。所有入口来自 Navigation Registry 与当前权限；无未开发路由。
- 不实现：趋势图、通知未读数、全局搜索后端、项目/测试业务、AI 能力中心、审计详情快照（首页不暴露敏感字段）。

## 3. 实际实现

| 文件 | 变更 |
|---|---|
| `apps/frontend/src/modules/home/home-page.tsx` | 重建页面：身份显示、Bento 组合、真实资源、命令面板、刷新与权限门控 |
| `apps/frontend/src/modules/home/home-page.module.css` | Bento/Surface/响应式/状态/动效样式 |
| `apps/frontend/src/modules/home/overview-card.tsx` | 深色任务活动焦点区、真实口径说明、事实行与无任务权限回退 |
| `apps/frontend/src/modules/home/task-activity-chart.tsx` | 7/14 天任务更新与已完成折线、键盘/触摸点、数据表与空/失败状态 |
| `apps/frontend/src/modules/home/health-card.tsx` | `/system/health` 真实依赖环、部分失败、重试与状态页入口 |
| `apps/frontend/src/modules/home/quick-access.tsx` | 授权入口网格 + 最近访问 |
| `apps/frontend/src/modules/home/activity-card.tsx` | 审计动态（`audit:read`，4 条，分类筛选）或任务动态回退（`task:read`） |
| `apps/frontend/src/modules/home/home-links.ts` / `activity-labels.ts` | 授权入口元数据、审计动作/模块中文映射 |
| `apps/frontend/src/design-system/components/command-palette.tsx` / `.module.css` | 可复用命令面板：本地授权索引、Ctrl/⌘K、方向键、Enter、Escape、焦点归还 |
| `apps/frontend/src/layouts/app-shell/navigation.ts` | 新增 `buildNavigationLeaves`，统一快捷入口/命令/最近访问的授权叶子 |
| `apps/frontend/src/layouts/app-shell/recent-visits.ts` | 最近访问按账号隔离、内部路径校验、权限变化清理 |
| `apps/frontend/src/layouts/app-shell/app-shell.tsx` | 记录最近访问时传入当前账号 |
| `apps/frontend/src/modules/account/api.ts` / `sidebar.tsx` | 共享 profile 请求，避免首页与账号菜单重复读取 |
| `apps/frontend/tests/*`、`apps/frontend/e2e/home*.ts` | 更新/新增首页、命令面板、导航、最近访问与视觉测试 |
| `docs/design/frontend-v2-components.json`、`FRONTEND-V2-COMPONENTS.md` | 登记 CommandPalette |
| `docs/frontend-v2/04_HOME.md`、`docs/standards/04-FRONTEND-STANDARD.md`、`docs/design/FRONTEND-V2-COLOR-SYSTEM.md` | 记录首页模式、数据/权限约束与对比度检查 |

未新增依赖，未改后端/OpenAPI/权限码/数据库。

## 4. 测试证据

| 检查 | 命令 | 结果 |
|---|---|---|
| 类型 | `tsc --noEmit` | 通过 |
| ESLint | `eslint .` | 通过 |
| Prettier | `prettier --check .` | 通过 |
| 组件登记 | `scripts/check-frontend-v2-components.py` | 通过（39 组件 / 4 布局） |
| 旧色扫描 | `scripts/check-frontend-legacy-colors.py` | 通过 |
| Token 对比度 | `scripts/check-frontend-contrast.py` | 通过（112 组） |
| 单元测试 | `vitest run` | 20 文件 / 97 项通过 |
| 首页 E2E | `playwright test e2e/home.spec.ts`（Chromium） | 16 项通过 |
| 首页 E2E | 同上（Firefox + WebKit） | 32 项通过 |
| 全量 E2E | `playwright test --project=chromium` | 60 项通过，3 项真实账号用例跳过 |
| 视觉回归 | `home-visual.spec.ts --project=visual` | 9 张基线通过，连续复跑稳定 |
| 生产构建 | `vite build` | 通过 |

### 构建体积

| 指标 | 首页改造前（登录页完成态） | 首页改造后 | 变化 |
|---|---|---|---|
| JS | 480.64 kB / gzip 145.45 kB | 505.70 kB / gzip 153.26 kB | +5.2% / +5.4% |
| CSS | 114.94 kB / gzip 17.12 kB | 129.88 kB / gzip 19.39 kB | +13.2% / +13.7% |
| 产物目录 | 592K | 628K | +36K |

### 渲染与请求

| 视口 | LCP | CLS | 横向溢出 | 管理员 API 请求 |
|---|---|---|---|---|
| 1440×900 | 100ms | 0 | 0 | 6（refresh/profile/projects/tasks/health/audit） |
| 1920×1080 | 68ms | 0 | 0 | 6 |
| 390×844 | 60ms | 0 | 0 | 6 |

- profile 由首页与账号菜单共享，只发 1 次；E2E 有专门断言。
- 普通用户（project/task）为 4 次；无数据权限时仅 refresh + profile；图表不新增请求。
- INP 未测量（NOT RUN）：仓库无 web-vitals/Lighthouse 采集；不以估算代替。

## 5. 24 项验收

| ID | 结果 | 证据 / 说明 |
|---|---|---|
| H01 | PASS | [home-capability-matrix.md](home-capability-matrix.md)：所有模块/入口标注 API、权限、数据语义；任务趋势为 PARTIAL 并标注口径，平台全事件趋势/通知/全局搜索 EXCLUDED |
| H02 | PASS | 1440/1920 非等宽 Bento；截图 `home-1440-dark-full.png`、`home-1920-dark.png`；沿用 App Shell 与登录页 Token |
| H03 | PASS | 长显示名称换行测试（390/320 无溢出）；等宽时间/数字；`overflowX=0` |
| H04 | PASS | axe WCAG 2 A/AA 双主题通过；Token 112 组对比度；深色焦点区文本 8.73–13:1 |
| H05 | PASS（fixture 会话） | 标题使用 profile display_name，失败回退 username；退出登录跳转 `/login`；真实多账号切换未执行（dev 无账号） |
| H06 | PASS | 快捷入口/命令面板仅来自 Navigation Registry 授权叶子；E2E 实际进入 `/app/account`；无假入口 |
| H07 | PASS | 命令面板单测 + E2E：Ctrl+K、输入过滤、方向键、Enter、Escape、空结果、焦点归还 |
| H08 | PASS | 最近访问按账号键隔离；非法/越权路径在读取时清理；单测覆盖双账号与 `/design` 过滤 |
| H09 | PASS | 任务趋势来自 `/tasks` 最近 100 条；7/14 天、本地日期、单位与“最后更新”口径在图表和说明中一致；不冒充平台全事件 |
| H10 | PASS | E2E：7/14 切换、键盘点/提示、数据表、空态；任务数据为本地计算，范围切换无过期响应覆盖 |
| H11 | PASS | `/system/health` 真实依赖；3/3 与 2/3 两种状态；失败依赖显示“异常”且不计正常；局部错误不阻塞其他模块 |
| H12 | PASS | 审计最近 4 条、分类筛选走真实 `category` 参数；无审计权限回退当前账号任务动态；首页不展示审计 before/after |
| H13 | PASS | 空、全失败、局部失败（审计失败但健康保留）、无权限、加载、旧数据标记均有测试 |
| H14 | PASS | 刷新保留旧数据并标记“更新中/显示上次数据”；局部重试；无自动轮询；共享 profile 去重 |
| H15 | PASS | 面板进入 200ms；`prefers-reduced-motion` 下计算 `animation-name: none`；无常驻动画 |
| H16 | PASS | 1920/1440/1024/768/390/320 截图与 `scrollWidth=clientWidth`；无横向溢出；触屏入口为真实链接/按钮 |
| H17 | PASS（前端门控） | 无权限时不请求 projects/tasks/health/audit；服务端鉴权未改；真实角色矩阵未执行（dev 无账号） |
| H18 | PASS | 首页不展示 source_ip/request_id/before/after/令牌/内部堆栈；生产产物扫描无 demo 标记 |
| H19 | PASS | 无示例数据、状态切换器、模拟成功、未开发入口；生产构建无 `/design` 路由 |
| H20 | PASS | 复用 App Shell/Surface/Button/PageSection/EmptyState 等；新增 CommandPalette 已登记；无新依赖 |
| H21 | PASS（INP NOT RUN） | 构建 +36K；LCP 60–100ms，CLS 0；管理员 6 个请求且 profile 去重；无 JS 运行错误；chunk 超过 500k 警告见遗留 |
| H22 | PASS | 全量 Chromium 60 项；首页 Firefox/WebKit 32 项；登录三浏览器 48 项；首页视觉 9 项，全量视觉 43 项 |
| H23 | PASS | 本报告、能力矩阵、截图、资产登记、测试命令与偏差/限制齐全 |
| H24 | NOT RUN | 等待用户人工查看正式页面（G6） |

## 6. 截图

目录：`artifacts/orbit-home/`

- 视口：`home-1440-dark-full.png`、`home-1440-light-full.png`、`home-1920-dark.png`、`home-1024-dark-full.png`、`home-768-dark.png`、`home-390-dark.png`、`home-390-dark-full.png`、`home-320-dark-full.png`
- 状态：`home-command-dark.png`、`home-health-partial-dark.png`、`home-empty-dark.png`
- 生产构建：`home-prod-1440-dark.png`、`home-prod-1920-dark.png`、`home-prod-390-dark.png`、`home-prod-metrics.json`
- 视觉基线：`apps/frontend/e2e/visual-baselines/darwin/home-*.png`（9 张已更新）

## 7. 设计偏差

- 原型“平台活动趋势（全部事件 + 其中任务）”改为“任务活动趋势（任务更新 + 其中已完成）”：无审计聚合 API；使用现有 `/tasks` 最近 100 条，按最后更新时间归入本地日期，并在图注/数据表说明，不冒充平台全事件。
- 深色数据焦点区沿用 Demo 的深绿/焦糖氛围，但使用新增 `home-hero-*` 语义 Token；浅色主题保留深色焦点区，正文与表单仍随主题。
- 全局侧栏已按 Demo 收紧为 216px / 折叠 68px、深焦糖底、42px 行高、英文分组标签与青柠选中态；顶栏保持 60px（Demo 65），并保留 12px 内嵌圆角外壳。内容宽 1124 vs Demo 1164。
- 运行状态显示真实 3 个依赖（PostgreSQL/Redis/RabbitMQ），不虚构 4 个服务或 uptime。
- 快捷入口展示 4 个优先项，其余通过命令面板；“全部”不堆积。
- 最近动态 4 条，审计优先、任务回退；首页不开放审计详情。
- 命令面板只在首页触发（Ctrl/⌘K），未改全局 TopBar。
- 未新增全局“减少动效”开关，沿用系统 `prefers-reduced-motion`，避免与登录页局部控件形成两套偏好。
- 保留 Demo 的“开始工作”分区标题与页脚信息，但不复制 Demo 标记、状态切换器或不实更新时间。

## 8. 已知问题与阻塞

1. **任务趋势口径限制**：仅统计 `/tasks` 最近 100 条、按最后更新时间计一次，不代表审计事件总量；页面已标注，真实账号仍需核对数据密度与业务解释。
2. **真实账号/真实接口联调未执行**：dev `identity_users` 为空；证据基于真实形状 fixture 与既有后端契约。上线前需用真实账号复核首页权限差异、审计/健康与任务数据。
3. **垂直滚动**：1440×900 内容高约 963px，内部滚动约 63px；1024/390/320 为长页面。无横向溢出；若要求首屏完全装下，可再压缩图表/事实行。
4. **与 Demo 的剩余差异**：Demo 为 216/65 无内嵌边距外壳、4 个示例服务、固定平台趋势与状态切换器；正式系统使用 216/68 侧栏、60px 顶栏、12px 内嵌圆角外壳、真实 3 依赖、真实任务口径且不展示 Demo/模拟控件。完全 1:1 仍需改外壳几何或引入示例数据。
5. **INP 未测量；生产 JS chunk 506.59 kB 超过 Vite 500 kB 提示阈值**（构建成功，非错误）；后续可按页面拆包或延迟加载图表。
6. **HMR 观察**：dev 8080 曾短暂保留旧模块，已在 8080 复跑首页 16 项与全量视觉 43 项通过；正式证据同时使用独立 Vite 41747。

## 9. 回滚

本批未提交。回滚需恢复：

```sh
git restore apps/frontend/src/modules/home \
  apps/frontend/src/design-system/components/command-palette.tsx \
  apps/frontend/src/design-system/components/command-palette.module.css \
  apps/frontend/src/design-system/index.ts \
  apps/frontend/src/layouts/app-shell/navigation.ts \
  apps/frontend/src/layouts/app-shell/recent-visits.ts \
  apps/frontend/src/layouts/app-shell/app-shell.tsx \
  apps/frontend/src/layouts/app-shell/sidebar.tsx \
  apps/frontend/src/modules/account/api.ts \
  apps/frontend/tests/home-page.test.tsx apps/frontend/tests/command-palette.test.tsx \
  apps/frontend/tests/navigation.test.ts apps/frontend/tests/recent-visits.test.ts \
  apps/frontend/tests/setup.ts \
  apps/frontend/e2e/home.spec.ts apps/frontend/e2e/home-visual.spec.ts \
  apps/frontend/e2e/home-real.spec.ts apps/frontend/e2e/login.spec.ts \
  apps/frontend/e2e/login-real.spec.ts apps/frontend/e2e/users-real.spec.ts \
  apps/frontend/e2e/visual-baselines/darwin/home-*.png \
  docs/design/frontend-v2-components.json docs/design/FRONTEND-V2-COMPONENTS.md \
  docs/design/FRONTEND-V2-COLOR-SYSTEM.md docs/standards/04-FRONTEND-STANDARD.md \
  docs/frontend-v2/04_HOME.md scripts/check-frontend-contrast.py
```

新增文件一并删除：`modules/home/{overview-card,health-card,quick-access,activity-card,home-links,activity-labels}.tsx`、`command-palette.*`、`tests/{command-palette,recent-visits}.test.*`。