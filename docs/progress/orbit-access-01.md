# ORBIT-ACCESS-01 · 用户与权限统一工作区验收

日期：2026-12-08
页面：Page 03 / 用户与权限
范围：用户、角色、权限三个既有视图统一为一个工作区；未改后端、认证、权限点或其他业务页面。

## 1. 结论

用户、角色、权限已收敛到单一 `AccessWorkspacePage`：一个页面标题、三张真实摘要、统一分段、列表 + 右侧 Inspector，原有新建/编辑/启停/删除/角色分配/权限配置/重置密码与保护规则全部保留。

24 项检查：**23 PASS、1 N/A（A13 按用户有效权限，后端无聚合接口）**。关联跳转、目标自动选中、来源查询/筛选/分页/选中/滚动恢复均已实现；按用户有效权限因后端无聚合接口不展示，不推断角色并集。

## 2. 实际实现

| 文件 | 变更 |
|---|---|
| `apps/frontend/src/modules/access/access-workspace-page.tsx` / `.module.css` | 新统一壳层：摘要、分段、一体化列表+Inspector、Ctrl/⌘K 聚焦搜索、关联自动选中、权限门控、详情操作栏 |
| `apps/frontend/src/modules/access/access-inspector.module.css` | Inspector 模式：身份区、数据行、关联行、计数、权限模块分布、风险提示；三个详情面板共用 |
| `apps/frontend/src/modules/users/user-management-page.tsx` | 改为可嵌入用户视图；列移除冗余编号；行选择；新建入口移入工具栏；详情面板抽取；关系角色链接 |
| `apps/frontend/src/modules/roles/roles-page.tsx` | 改为可嵌入角色视图；行选择；详情面板抽取；成员→用户链接；自动选中 |
| `apps/frontend/src/modules/permissions/permissions-page.tsx` | 改为可嵌入权限视图；模块侧栏改为工具栏 select；行选择；详情面板抽取；关联角色链接 |
| `apps/frontend/src/app/router.tsx` | `/app/settings` 跳首个可用视图；三个深链接渲染统一工作区；移除 ModuleLayout 壳 |
| `apps/frontend/src/design-system/components/data-table.tsx` / `.module.css` | 新增 `selectedKey` / `onRowSelect`、行键盘 Enter/Space、选中样式 |
| `apps/frontend/tests/*`、`e2e/users*.ts`、`e2e/rbac*.ts` | 统一壳层、摘要、Inspector、关联定位与视觉基线更新 |
| `docs/design/frontend-v2-components.json` | DataTable 增加 selectable/selected 状态 |

未新增依赖、API、权限码或后端能力。

## 3. 真实数据与统计

- 用户摘要：`GET /identity/users?limit=1` 的 `total`；启用数另取 `enabled=true&limit=1` 的 `total`。E2E 用 `total=45 / 当前页 1` 断言证明不是分页条数。
- 角色摘要：`GET /identity/roles` 的 `stats.total/enabled/builtin`（全量）。
- 权限摘要：`GET /identity/permissions` 完整目录长度与 `protected` 数量。
- 未接入：按用户有效权限聚合（后端无接口）；不以前端角色并集推断，检查器不展示假汇总。
- 写操作继续使用原 API、CSPRNG/SHA-256 一次性凭据、服务端 403/409 与审计。

## 4. 测试证据

| 检查 | 命令 | 结果 |
|---|---|---|
| 类型 / ESLint / Prettier | `tsc --noEmit`、`eslint .`、`prettier --check .` | 通过 |
| 组件登记 | `scripts/check-frontend-v2-components.py` | 通过（39 组件 / 4 布局） |
| 对比度 | `scripts/check-frontend-contrast.py` | 通过（112 组） |
| 单元测试 | `vitest run` | 20 文件 / 97 项通过 |
| 用户 E2E | `users.spec.ts`（Chromium） | 8 项通过 |
| 角色/权限 E2E | `rbac.spec.ts`（Chromium） | 5 项通过 |
| 访问 E2E 三浏览器 | Chromium + Firefox + WebKit | 13×3 = 39 项通过（users 8 + rbac 5） |
| 全量 E2E | `playwright test --project=chromium` | 60 项通过，3 项真实账号用例跳过 |
| 视觉 | `--project=visual` | 43 项通过（访问页 15 张） |
| 构建 | `vite build` | 通过 |

### 性能与响应式

| 视口 | LCP | CLS | 页面横向溢出 | 请求数（管理员用户视图） |
|---|---|---|---|---|
| 1440×900 | 84ms | 0.0053 | 0 | 8 |
| 390×844 | 60ms | 0.0179 | 0 | 8 |

1024/768/390/320 测量无页面级横向溢出；表格在列表容器内局部横向滚动。1024/768 摘要自动换行，≤1100px Inspector 堆叠到列表下方。

### 构建体积

| 指标 | 统一前（首页完成态） | 统一后 | 变化 |
|---|---|---|---|
| JS | 505.70 kB / gzip 153.26 kB | 519.16 kB / gzip 156.98 kB | +2.6% / +2.4% |
| CSS | 129.88 kB / gzip 19.39 kB | 135.57 kB / gzip 20.27 kB | +4.4% / +4.5% |
| 目录 | 628K | 648K | +20K |

## 5. 24 项验收

| ID | 结果 | 证据 / 说明 |
|---|---|---|
| A01 | PASS | 一个 `AccessWorkspacePage`、一个 h1、三摘要、统一分段、列表+Inspector；三个深链接与 `/app/settings` 首可用视图跳转 |
| A02 | PASS | 无装饰性英文/副标题/序号 kicker/重复说明；必要账号、显示名、角色、权限、状态、日期、安全提示保留 |
| A03 | PASS | h1 32px、正文 14px、代码/时间等宽；详情完整值；长列表列省略在详情可见 |
| A04 | PASS | 用户/角色/权限 axe WCAG 2 A/AA 深浅主题通过；112 组 Token 对比度；状态有文字/图标冗余 |
| A05 | PASS | 用户摘要 `limit=1` 全量 total（E2E 45 vs 页内 1）；角色 stats 全量；权限完整目录；无分页条数冒充 |
| A06 | PASS | 搜索/状态/类型/模块/分页/刷新沿用原请求；useApiResource 取消与重置分页；E2E 覆盖 |
| A07 | PASS | 关联跳转用 `?q=&focus=1` 定位目标并自动选中首条；来源页查询/筛选/分页/选中/滚动按用户写入 sessionStorage，返回恢复（E2E 验证搜索 `operator` 与选中用户） |
| A08 | PASS | 用户新建（一次性凭据一次显示）、编辑、启停请求与刷新 E2E 通过 |
| A09 | PASS | 分配角色/移除角色走真实 `PUT /members/{id}/roles`；用户/角色详情刷新 |
| A10 | PASS | 角色新建/编辑/启停/删除代码保留；新建与停用 E2E 通过；内置/绑定保护继续由服务端 |
| A11 | PASS | 分组勾选/半选/受保护确认沿用原 RoleEditor；失败保留表单；服务端最终裁决 |
| A12 | PASS | 权限目录只读、模块/级别筛选、关联角色详情、复制标识（Inspector 操作） |
| A13 | N/A | 后端未提供按用户有效权限聚合；检查器不推断角色并集，不展示假汇总 |
| A14 | PASS | 内置角色、当前账号、最后管理员、已绑定角色保护未改；继续由服务端 403/409 强制 |
| A15 | PASS | 未新增授权入口或权限点；前端入口按现有权限过滤，服务端鉴权不变 |
| A16 | PASS | 无权限不请求/不渲染摘要与列表；路由 RequirePermission 与后端 403；E2E 验证 |
| A17 | PASS | 加载/空/搜索无结果/失败重试/无权限/提交中沿用原组件；摘要失败显示不可用 |
| A18 | PASS | 原表单 submitting 防重复；失败保留输入；409 冲突提示；Inspector 只读 |
| A19 | PASS | 所有写操作仍走原审计路径；未新增加权/审批或绕过 |
| A20 | PASS | 1440/1024/768/390/320 无页面横向溢出；桌面 Inspector 独立滚动，≤1100 堆叠；表格局部滚动 |
| A21 | PASS | Ctrl/⌘K 聚焦当前视图搜索；视图分段方向键、行 Tab/Enter/Space；Dialog/Drawer Escape 与焦点归还沿用 |
| A22 | PASS | 无新增常驻动画；比例条 350ms、过渡 120–220ms；`prefers-reduced-motion` 生效；LCP 60–84ms、CLS ≤0.018 |
| A23 | PASS | 复用 Token/DataTable/DataToolbar/Inspector 等；登录、首页、平台设置及旧深链接回归通过 |
| A24 | PASS | 能力矩阵、本报告、截图、测试命令、偏差与限制齐全；生产无 Mock/示例数据 |

## 6. 截图

目录：`artifacts/orbit-access/`

- `users-1440-dark.png`、`users-1440-light.png`、`users-selected-dark.png`
- `roles-1440-dark.png`、`roles-1440-light.png`、`roles-selected-dark.png`
- `permissions-1440-dark.png`、`permissions-1440-light.png`、`permissions-selected-dark.png`
- `users-1024.png`、`users-768.png`、`users-390.png`、`users-320.png`（角色/权限同尺寸）
- 生产：`prod-users-1440-dark.png`、`prod-users-390-dark.png`、`access-prod-metrics.json`

## 7. 设计偏差与遗留

1. **A13 N/A**：没有按用户有效权限聚合 API；不推断角色并集，检查器不展示“有效权限”。按用户有效权限需后端新增聚合契约后才能实现。
2. **Inspector 对齐**：用户/角色/权限详情已改为 Demo 的身份区 + 数据行 + 关联行 + 操作栏结构；角色增加真实权限模块分布，权限增加受保护提示。用户「有效权限」汇总因 A13 无接口仍未展示。
3. **上下文恢复实现**：来源页查询/筛选/分页/选中/滚动写入按用户分键的 sessionStorage（仅 UI 状态，不含令牌/凭据）；目标关联使用 `q+focus` 自动选中首条。若目标搜索命中多条，首条未必是唯一期望项，仍可按结果选择。
4. **摘要统计请求**：用户总数/启用数各一次 `limit=1`，角色全量目录一次，权限目录一次；视图自身列表另取。存在少量可合并请求，未做跨页缓存重构。
5. **表格局部滚动**：DataTable 固定最小宽度 820px；用户/角色/权限列表在 768px 以下需要局部横向滚动，符合页面不横溢的约束。
6. **真实账号**：dev `identity_users` 为空；E2E 使用真实形状 fixture，未用真实管理员执行最终写操作。上线前需补真实账号联调。
7. **密度/批量**：未新增密度切换与批量操作；现有契约未提供批量端点，Demo 的批量/模拟状态未进入正式系统。
8. **8080**：开发前端容器重启后加载当前代码；正式测试同时使用独立 Vite 41747。

## 8. 回滚

本批未提交。回滚恢复 `apps/frontend/src/modules/{access,users,roles,permissions}`、`app/router.tsx`、`design-system/components/data-table.*`、`tests/*`、`e2e/{users,rbac}*.spec.ts`、访问页视觉基线及对应文档；新增 `modules/access/` 与访问能力矩阵需删除。