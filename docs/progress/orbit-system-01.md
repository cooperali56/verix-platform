# ORBIT-SYSTEM-01 · System Console 系统设置中心验收

日期：2026-12-08
页面：Page 05 / 系统设置
范围：平台运行状态、系统参数、认证与安全、审计、后台任务、调度、系统信息；保留登录、首页、用户与权限、个人设置；不进入项目/测试/AI 业务。

## 1. 结论

系统设置已统一为一个 System Console：`/app/platform` 默认运行状态，七类真实能力共用页头、顶部横向分类、权限守卫和 Deep Black 主题。监控使用 Bento，配置使用主表单+右侧状态，数据使用列表+固定 Inspector；顶部一栏横向分类切换。

26 项检查：**24 PASS、1 N/A（S14 历史指标趋势，无历史采样 API）、1 NOT RUN（S26 人工验收，等待用户确认）**。

## 2. 核心实现

- 统一入口 `/app/platform` → `/health`；侧栏入口由「平台设置」更名为「系统设置」；用户与权限保持独立。
- 采用 Demo 的顶部横向分类（图标 + 下划线 active），不使用左侧二级栏；760px 以下横向滚动；分类由真实权限过滤。
- 默认运行状态仅 `system:read` 可见；无权限时按第一个可用分类进入。
- 运行状态：真实三项指标（依赖/任务服务/队列）+ 服务健康环 + 检查条 + 最近审计事件 + 授权快捷入口；无历史指标不画趋势。
- 系统参数：真实白名单 5 键、版本、原值→新值差异、保存确认、409 保留草稿、右侧配置状态/审计入口。
- 认证与安全：登录失败阈值，`confirm_security` 二次确认，服务端审计。
- 审计：列表按 Demo 重排为「操作/编号、用户、结果、时间、详情」，搜索/状态/重置 + 更多筛选；右侧固定详情 Inspector，真实服务端筛选/分页/导出，只读。
- 后台任务：真实状态/进度/结果/尝试；取消/重试按权限与服务端状态机。
- 调度：真实 interval/version/next_run_at，启停/间隔更新；不在浏览器计算 cron。
- 系统信息：真实版本/API 版本/公开默认值；不暴露环境变量/连接串/路径。
- Ctrl/⌘K 复用 CommandPalette 搜索分类；表格/抽屉/确认/焦点/减少动效沿用公共体系。

## 3. 能力与数据

完整映射见 [system-settings-capability-matrix.md](system-settings-capability-matrix.md)。

- 配置白名单：`platform_name`、`login_attempts`、`default_theme`、`default_locale`、`default_density`；保存后立即生效，后端缓存失效并审计。
- 审计服务端筛选分页，导出最多 1000 条 NDJSON；只读。
- 任务详情使用 `result/attempts`，没有独立日志 API，不生成假日志。
- 健康仅当前 readiness/依赖/服务；无历史采样，不展示 24h/7d 假趋势。
- 调度 `next_run_at` 直接采用服务端；无新建/删除契约。

## 4. 测试证据

| 检查 | 命令 | 结果 |
|---|---|---|
| 类型 / ESLint / Prettier | `tsc --noEmit`、`eslint .`、`prettier --check .` | 通过 |
| 单元 | `vitest run` | 20 文件 / 97 项通过 |
| 设置 E2E Chromium | `settings.spec.ts` | 15 项通过（默认健康、差异确认、409、安全确认、审计/任务/调度/健康/信息、CtrlK、axe） |
| 设置三浏览器 | Firefox/WebKit | 30 项通过（各 15） |
| 全量 Chromium | `playwright test --project=chromium` | 69 项通过，3 项真实账号跳过 |
| 视觉 | `--project=visual` | 43 张通过（七类系统视图 + 原有页面） |
| Token 对比度 | `check-frontend-contrast.py` | 112 组通过 |
| 构建 | `vite build` | 通过 |

### 性能与响应式

| 视口 | LCP | CLS | 请求数 |
|---|---|---|---|
| 1440 运行状态 | 60ms | 0 | 5（refresh/profile/health/services/audit） |
| 390 运行状态 | 60ms | 0.001 | 5 |
| 1440 系统参数 | 56ms | 0 | 3（refresh/profile/config） |
| 390 系统参数 | 56ms | 0 | 3 |

390/768/1024/1440 六类视图测量无页面级横向溢出；表格局部滚动可用；配置侧栏在 900px 以下堆叠。

### 构建体积

- JS 543.60 kB / gzip 162.16 kB
- CSS 156.28 kB / gzip 23.58 kB
- dist 688K
- 单 chunk >500kB 为既有警告，本批未拆分。

## 5. 26 项验收

| ID | 结果 | 证据 / 说明 |
|---|---|---|
| S01 | PASS | 能力矩阵覆盖七类、API、权限、字段、数据源与排除项 |
| S02 | PASS | 所有可接入能力有入口；PARTIAL：无历史指标、无独立任务日志，已单列 |
| S03 | PASS | 单入口、默认 health、七深链接、刷新/返回、权限分类；RBAC 独立 |
| S04 | PASS | 白名单 5 键、类型/范围/默认/版本/生效方式真实 |
| S05 | PASS | 差异面板、保存确认、服务端持久化/缓存失效；E2E |
| S06 | PASS | 409 保留草稿；未保存保护；保存中禁用；重置；差异确认 |
| S07 | PASS | 登录失败阈值二次确认、`confirm_security`、审计 |
| S08 | PASS | 审计服务端筛选/分页/详情/导出；只读 |
| S09 | PASS | 审计无改删入口；敏感字段由后端模型/UI 控制 |
| S10 | PASS（日志 N/A） | 真实列表/详情/进度/result/attempts；无独立日志 API，不伪造 |
| S11 | PASS | 取消/重试权限、状态机、确认与失败回显；E2E |
| S12 | PASS | 真实 interval/version/next_run_at，启停确认；E2E |
| S13 | PASS | ready/unavailable、依赖、任务服务/队列分别展示；未知不标正常 |
| S14 | N/A | 无历史指标 API；不展示 Demo 的 24h/7d 趋势 |
| S15 | PASS | 真实 version/defaults；无敏感元数据 |
| S16 | PASS | 直接 URL/写权限由 RequirePermission + 服务端保护；E2E 无权限 |
| S17 | PASS | 配置/任务/调度沿用后端审计；失败不伪造成功 |
| S18 | PASS | 加载/空/异常/无权限/局部失败/重试；403 独立处理 |
| S19 | PASS | Deep Black Surface + 功能色；深浅主题 axe/视觉 |
| S20 | PASS | 去装饰英文/重复标题/说明；必要编号/安全提示保留 |
| S21 | PASS | 390/768/1024/1440 无全页横向溢出；表格局部滚动 |
| S22 | PASS | axe 七类视图；键盘 CtrlK、抽屉/确认焦点、减少动效 |
| S23 | PASS | LCP 56–60ms、CLS ≤0.001、无 JS 异常；请求数 3–5；查询取消/卸载清理 |
| S24 | PASS | 登录/首页/RBAC/个人设置/Deep Black 全量回归 |
| S25 | PASS | SystemConsole 布局/页面模式登记；构建/lint/测试/视觉证据 |
| S26 | NOT RUN | 人工验收待用户确认 |

## 6. 截图

目录：`artifacts/orbit-system/`

- 1440 深色：`health-1440-dark.png`、`general-1440-dark.png`、`security-1440-dark.png`、`audit-1440-dark.png`、`tasks-1440-dark.png`、`schedule-1440-dark.png`、`about-1440-dark.png`
- 1440 浅色：`health-1440-light.png`、`general-1440-light.png`
- 1024/768/390/320：health/general/audit 代表性截图
- 状态：`general-diff-1440-dark.png`、`general-confirm-1440-dark.png`、`audit-detail-1440-dark.png`
- 性能：`system-prod-metrics.json`

## 7. 设计偏差与遗留

1. S14 N/A：无历史指标采样 API；运行状态不展示趋势/均值。图表相关检查不伪造。
2. S10 日志 N/A：无独立任务日志接口；只展示后端 result/attempts。
4. 配置保存统一次确认；安全组额外 `confirm_security`。
5. 真实多账号/多服务/任务并发联调依赖可用 dev 数据；E2E 使用真实接口形状 fixture。
6. 单 JS chunk >500kB 为既有基线警告，本批未拆分。

## 8. 公共资产

- 布局：SystemConsoleLayout（顶部横向 7 分类、权限过滤、CtrlK），已登记为 `layout.system-console`。
- 页面模式：监控 Bento / 配置主+侧栏 / 数据列表+固定 Inspector；登记在 [08_SYSTEM](../frontend-v2/08_SYSTEM.md) 与组件清单。
- 未新增第三方依赖或公共组件 API；复用 Surface、DataTable、Drawer、ConfirmDialog、FormField、StatusBadge、CommandPalette 等。

## 9. 回滚

未提交。回滚恢复 `system-console-layout.tsx`、`platform-settings.module.css`、导航/路由、health/config/audit/tasks/schedule/about 页面、测试与视觉基线；删除 `08_SYSTEM`、能力矩阵与本报告。旧 PlatformLayout 已移除，回滚可从 Git 历史恢复。
