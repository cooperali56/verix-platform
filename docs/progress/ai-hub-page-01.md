# AI Hub · Page 01 Workspace V3 实施与验收记录

- 日期：2026-12-09
- 范围：AI Hub 专属分组导航、Overview 页、AI First 主舞台、最近构建/使用/编辑、辅助入口、深浅色/响应式/异常状态、真实 API 与权限接入。
- 依据：`AI_HUB_DESIGN_SYSTEM_V3.md`、`01_WORKSPACE_SPEC.md`、`01_WORKSPACE_CODEX.md`、`VERIX_AIHub_Workspace_V3.html` 及深浅色参考图。
- 结论：页面主体、AI 主舞台、真实最近数据与访问控制已实施；能力发现/执行/Builder 闭环因后端列表契约及 Page 02–04 未交付而 **BLOCKED**。未开始 Page 02，未提交、推送或部署。

## 1. 实际访问方式

1. 使用 `operator` 登录开发栈：`http://127.0.0.1:8080/login`。
2. 进入 `http://127.0.0.1:8080/app/ai`；全局侧栏出现「AI Hub」。
3. 项目选择「AI Hub 验收项目」后，最近构建/使用/编辑读取真实接口。
4. 主题切换使用顶栏按钮；窄屏使用页面内「AI Hub 导航」。

> 验收项目归属于 `operator`；`cooper` 作为超级管理员可以看到项目，但「最近构建」按 owner 过滤，不会显示 operator 的工作空间。这是后端真实行为，不是空数据。

## 2. 实现范围

- 新增 `/app/ai` 路由与 AI Hub 本地分组导航（WORKSPACE / DEVELOP / OPERATE）。
- AI First Hero：使用 AI / 创建 AI 模式，输入在模式切换时保留；示例仅预填。
- Intelligence Core：本地 SVG/CSS 概念图，装饰性隐藏于无障碍树，不代表真实依赖或运行状态。
- 能力发现：按后端实际契约显示 BLOCKED 状态；没有用示例能力冒充真实能力。
- 最近构建：`GET /ai/builder/workspaces`；最近使用：`GET /ai/runs`；最近编辑：`GET /ai/assets`。
- 每块独立加载、空态、403、失败重试和范围说明；切换项目会清空输入并隔离旧响应。
- 辅助入口（手动创建资产、首次配置模型）及未交付页面入口均禁用并说明依赖页面。
- 复用 Frontend V2 App Shell、导航注册表、RequirePermission、PageHeader、Surface、Button、Input、EmptyState、ErrorState、Skeleton、StatusBadge、StatusPage、Icon、useFocusTrap、useApiResource、useDocumentTitle 与语义 Token。

## 3. API / 权限映射

| 用途 | 实际接口 | 权限 | 结果 |
|---|---|---|---|
| 项目上下文 | `GET /api/v1/projects` | `project:read` | 真实列表，按用户选择 |
| 最近构建 | `GET /api/v1/ai/builder/workspaces?project_id=` | `ai:builder:use` | 真实列表，接口上限 100，按 `updated_at` 倒序 |
| 最近使用 | `GET /api/v1/ai/runs?project_id=` | `ai:run:read` | 真实列表，接口上限 100，按 `created_at` 倒序 |
| 最近编辑 | `GET /api/v1/ai/assets?project_id=` | `ai:asset:read` | 真实列表，按 `updated_at` 倒序 |
| 能力发现 | 缺 `GET /api/v1/ai/capabilities` 与正式版本查询 | `ai:capability:read` | **BLOCKED** |
| 使用 AI | Page 04 Execution Studio 未交付；`POST /ai/runs` 未从本页调用 | `ai:run:submit` | **BLOCKED** |
| 创建 AI | Page 02 Builder Studio 未交付；未调用 `POST /ai/builder/workspaces` | `ai:builder:use` | **BLOCKED** |

约束：不新增后端接口，不修改后端契约，不直连模型/MCP，不写模拟执行结果；Builder 初始需求仅在后续真实入口可用时预填。

## 4. W01–W10 验收

| ID | 结果 | 证据与说明 |
|---|---|---|
| W01 | PASS | `/app/ai` 位于现有 App Shell；AI Hub 分组导航高亮正确；完整 Chromium 81 PASS / 4 skip；三浏览器 AI Hub 用例通过 |
| W02 | PASS | 默认使用 AI；模式切换保留输入；示例仅预填；Enter/键盘可操作；无自动能力路由 |
| W03 | BLOCKED | 后端无 Capability 列表与版本查询；搜索/分类/版本选择未伪造，页面明确 BLOCKED |
| W04 | BLOCKED | Execution Studio（Page 04）未交付；不创建伪执行、不提交 Run |
| W05 | PASS（Page 02 交付后） | Page 01 构建入口现导航到真实 `/app/ai/workspaces/new`；Page 02 已完成真实创建/预填；不在 Page 01 直接孤立写入 |
| W06 | BLOCKED（构建 PASS） | 最近构建/使用/编辑读取真实对象、状态、时间与范围说明；构建已链接到 Studio；Run/Asset 目标页仍未交付 |
| W07 | PASS | 首次空态、区块独立失败重试、403、整体项目错误、加载骨架均实现；能力搜索无匹配因 W03 不适用 |
| W08 | PASS | 403 不冒充实数据；只读账号禁用操作；切换项目重挂载并中止旧请求；单元测试覆盖过期响应忽略 |
| W09 | PASS | 深/浅主题；1440/1280/390px；长名称无横向溢出；移动导航 Esc 关闭并恢复焦点；axe WCAG A/AA 0 violations |
| W10 | PASS | `pnpm check`、113 单元、构建、Chromium 81、AI Hub 三浏览器、视觉 43 通过；无生产 Mock、无密钥、无新依赖、无新全局主题/壳 |

总体：**BLOCKED**（页面与真实最近数据通过；W03/W04 及 Run/Asset 目标页仍未交付，不能宣称完整使用 AI 闭环通过）。

> 2026-12-10 Page 02 交付后更新：Page 01 的「新建 AI 构建」「进入 Builder Studio」「最近构建」已接入真实 Builder；W05 转为 PASS，W06 的构建链接转为可用。能力目录与 Execution Studio 仍按原限制 BLOCKED。

## 5. 测试与证据

| 项 | 命令 | 结果 |
|---|---|---|
| 前端门禁 | `pnpm --filter @verix/frontend check` | typecheck / lint / format / components / 112 对比度 / 旧色扫描 PASS |
| 单元测试 | `pnpm --filter @verix/frontend test` | 26 files / 113 tests PASS |
| 构建 | `pnpm --filter @verix/frontend build` | PASS |
| Chromium 全量 | `playwright test --project=chromium` | 81 PASS / 4 skip |
| AI Hub 三浏览器 | `playwright test e2e/ai-hub.spec.ts` | Chromium 9 PASS +1 skip；Firefox 9 PASS +1 skip；WebKit 9 PASS +1 skip |
| 视觉基线 | `playwright test --project=visual` | 43 PASS（AI Hub 导航导致 38 张基线更新） |
| 真实 API E2E | 带 `VERIX_E2E_URL` 与验收账号 | 1 PASS；校验项目、最近构建/使用/编辑和目标行 |
| 契约类型 | `verix.openapi` + `openapi-typescript` | `schema.d.ts` 与当前 OpenAPI 一致 |

实际浏览器截图（生产构建 + 真实 API 数据）：

- [深色 1440](../../artifacts/ai-hub/workspace-real-dark-1440.png)
- [浅色 1440](../../artifacts/ai-hub/workspace-real-light-1440.png)
- [深色 1280](../../artifacts/ai-hub/workspace-real-dark-1280.png)
- [深色 390](../../artifacts/ai-hub/workspace-real-dark-390.png)

## 6. 与 V3 确认 Demo 的差异

- 全局壳沿用 Frontend V2 的 216/68px 侧栏与 60px 顶栏，未改成 Demo 的 64px 图标轨道；AI Hub 本地导航放在主内容区内，宽 216/196px，而非 Demo 的 224px。
- 内容区受现有壳和双栏布局限制，1440px 下实际内容宽约 904px；未改为 Demo 的 1460px 单栏。
- 颜色全部映射到 V2 语义 Token，保留深岩暖灰、焦糖、青柠与信息蓝；未引入 Demo 的独立色板或玻璃/大面积渐变。
- Hero 圆角 16px（Token 上限）而非 Demo 的 18px；正文/标题字号沿用 V2 语义字号。
- 能力发现按真实契约显示 BLOCKED 面板；没有 Demo 的模拟能力卡、模拟运行、模拟 Builder 弹窗和评审状态控制器。
- 未交付页面入口以禁用 + 依赖说明呈现，不制造假路由；未实现顶部平级标签，保留冻结后的分组导航。

## 7. 环境、依赖与数据

- `verix-dev` 数据库从 `0011_rbac_management` 迁移到 `0018_ai_human_review`；AI Hub 权限与表结构来自仓库已有迁移，未新增后端接口。
- 浏览器/API 验证据此使用临时管理员完成；验收后已删除临时账号，并将「AI Hub 验收项目」及 3 个构建、2 条 Run、3 个资产归属到 `operator`。审计表保留测试动作记录（追加式日志不回删）。
- 视觉基线 38 张因新增 AI Hub 全局导航而更新；像素差异来自导航项与首页快捷入口。
- 未新增第三方依赖；未新增全局设计系统组件；新增均为 `modules/ai-hub` 内部组件。

## 8. Git 与后续

- 未执行 `git add`、commit、push、merge 或部署。
- 变更：`apps/frontend/src/modules/ai-hub/`、`e2e/ai-hub.spec.ts`、`tests/ai-hub-page.test.tsx`、导航/路由/权限守卫/首页快捷入口、OpenAPI 生成类型、38 张 macOS 视觉基线。
- 未触碰用户原有的 `docs/ai-hub/batch-02-f/`、`poc/ai-hub/` 未提交文件。
- 后续依赖：Page 02 Builder Studio、Page 03 Capabilities、Page 04 Execution Studio、Page 05 Assets、Page 06 Resources、Page 07 Runs；后端补充 Capability 列表与版本查询。
- 下一步：停止在 Page 01，等待人工验收与 Page 02 单独授权。
