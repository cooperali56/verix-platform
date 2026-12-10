# AI Hub · Page 02 AI Builder Studio V3 实施与验收记录

- 日期：2026-12-10
- 范围：My Workspaces、Builder Studio、Build/Edit/Debug 模式、多轮构建对话、工作集与草稿编辑、Debug Console、Release Plan/Quality Gate 展示、SSE/取消/权限/异常。
- 依据：`AI_HUB_DESIGN_SYSTEM_V3.md`、`02_BUILDER_STUDIO_SPEC.md`、`02_BUILDER_STUDIO_CODEX.md`、`VERIX_AIHub_Builder_Studio_V3.html` 与三张确认截图。
- 结论：Studio 壳、工作空间管理、真实草稿编辑、Builder 消息/SSE/取消、调试台观测与发布计划展示已实施。**Page 02 总体 BLOCKED**：真实 Builder 模型/Worker 未配置，无法完成真实 AI 构建、草稿调试、计划生成与正式发布。未开始 Page 03，未提交、推送或部署。

## 1. 实际访问方式

1. 使用 `operator` 登录 `http://127.0.0.1:8080/login`。
2. My Workspaces：`http://127.0.0.1:8080/app/ai/workspaces`。
3. 新建工作空间：`http://127.0.0.1:8080/app/ai/workspaces/new`。
4. Studio：`http://127.0.0.1:8080/app/ai/workspaces/{workspaceId}`。
5. 从 Page 01 的「新建 AI 构建」「进入 Builder Studio」进入同一真实创建/Studio 流程。

开发栈当前数据（已归属 `operator`）：

- 项目 `AI Hub Builder 验收项目`（`01a25dab-61e5-799a-a9c9-dd77ea55aa28`）。
- `真实构建工作空间（已重命名）`（`WSP-000004`）与 `Builder Studio 最终验收`（`WSP-000007`）。
- 真实 Agent 草稿 `真实 Agent 草稿`（`AST-000004`，当前 v10，草稿）。
- 真实 Builder Run 均为取消终态；详见第 5 节。

## 2. 实现范围

- 复用 Page 01 AI Hub 分组导航，My Workspaces 激活并可从 Overview/Page 01 进入。
- My Workspaces：真实列表、创建、重命名、归档、项目切换、刷新恢复；归档不删除正式资产/Run。
- Studio：单 Workspace 的 Build（默认、调试台收起）、Edit（扩大编辑器）、Debug（展开调试台）；三模式共享消息、工作集、选中资产、输入和未保存状态。
- 对话：真实持久消息、Builder 发送、SSE 事件、终态同步、取消请求与终态区分、失败输入保留；不解析隐藏推理。
- 工作集：真实资产列表、草稿修订/正式版本、Agent/Prompt/Workflow/Skill 的可编辑字段；Tool/Knowledge 只读；Capability 由 Plan 单独标识。
- 草稿保存：真实 `PUT /ai/assets/{id}/draft`；保存前比对最新版本，冲突保留本地输入；服务端无 `expected_version`，存在竞态窗口。
- 调试台：Builder Run / Debug Run 列表、真实 Output/Trace/Validation/Events；未知用量显示未知；取消 API 按 Run 类型选择。
- 发布准备：真实 Plan 列表、依赖快照、checks、required_actions、requires、质量策略读取；不提供假发布按钮。
- 未交付入口明确禁用/说明；不制造假跳转、假执行或假发布。

## 3. Task A–J

| Task | 结果 | 说明 |
|---|---|---|
| A 契约审查 | PASS | 核对 Batch 03 Builder、Batch 02 Assets/Resources/Runs、Batch 05 Quality；记录契约缺口 |
| B Studio 壳与布局 | PASS | 复用 Page 01 壳；三模式与面板折叠；桌面/390px/深色/浅色 |
| C 工作空间与恢复 | PASS | 真实创建/列表/详情/重命名/归档/项目切换；消息与工作集恢复 |
| D 对话与事件 | BLOCKED（UI PASS） | 真实消息/SSE/取消代码完成；真实 Builder 模型与 Worker 未就绪，无法完成真实 AI 构建 |
| E 工作集与编辑器 | BLOCKED（部分 PASS） | Agent 真实配置可编辑保存；Prompt/Workflow/Skill 部分支持；Tool/Knowledge 只读；无公开“加入工作集”接口 |
| F Debug Console | BLOCKED | 真实 Builder/Debug Run 观测组件完成；草稿调试无公开接口，无模型/Worker 成功链路 |
| G 发布准备与质量 | BLOCKED（展示 PASS） | 真实 Plan/策略展示完成；Plan 生成、授权发布依赖 Builder 与 Page 03/后续页面，未提供假按钮 |
| H 权限异常视觉可靠性 | PASS | 403/空/失败/冲突/长名称/键盘/axe；项目切换隔离 |
| I 测试与验收 | PASS（可测范围） | 116 单元、93 Chromium、Builder 36 跨浏览器、43 视觉、真实 API E2E；真实 AI 闭环 BLOCKED |
| J 交付与停止 | PASS | 本报告、证据、限制与 Git 状态；未提交；未启动 Page 03 |

## 4. B01–B12

| ID | 结果 | 证据与说明 |
|---|---|---|
| B01 | PASS | V3 壳/导航/深浅色/1440/1280/390；Build/Edit/Debug 与折叠可操作；实际截图 |
| B02 | PASS | Page 01 入口启用；真实 UI 创建 Workspace、初始需求仅预填；真实重命名/归档/列表/刷新/项目切换 |
| B03 | BLOCKED | Builder 消息真实持久化与 SSE 终止可验证；但无 Builder 模型凭据、无 Worker 消费，真实 AI 创建 Agent 草稿未执行 |
| B04 | BLOCKED（手工保存 PASS） | 真实人工保存、版本递增、冲突保留输入通过；真实多轮 AI 构建未执行 |
| B05 | BLOCKED（部分 PASS） | Agent 真实配置编辑；Prompt/Workflow/Skill 有编辑路径；Tool/Knowledge 只读；无公开工作集加入接口；完整六类编辑器属 Page 05 |
| B06 | BLOCKED | 草稿 Debug 后端未提供；无模型/Worker；Builder/Debug Run 真实观测组件已实现，成功 Debug 链路未验证 |
| B07 | PASS | 认证 SSE（fetch）、after 游标、序号去重、终态 GET 校准、取消请求/终态区分；真实取消终态通过；真实断网注入 NOT RUN |
| B08 | BLOCKED | 真实 Plan/质量策略展示实现；后端无独立 Plan 生成接口，Builder 无法运行，未执行发布；无假发布按钮 |
| B09 | PASS | 真实项目切换隔离；403 不冒充实数据；无密钥/明文凭据/脚本执行入口；执行期撤权 NOT RUN |
| B10 | PASS | 空工作集、加载/失败/403、冲突、未保存切换保护、键盘、390px 无横向溢出、axe 0 violations |
| B11 | PASS | Page 01 回归与全量 Chromium 93；未新增重复全局壳/运行引擎；未交付目标无假跳转 |
| B12 | PASS | 本报告、API/SSE 清单、真实截图、测试结果、限制、Git 状态 |

总体：**BLOCKED**（Page 02 壳/管理/手工编辑/SSE/取消/观测/计划展示通过；真实 AI 创建、草稿调试、计划生成和发布闭环未通过）。

## 5. 真实 API 与证据

### 5.1 已使用接口

| 用途 | 接口 | 权限 | 结果 |
|---|---|---|---|
| 工作空间列表/创建/详情/重命名/归档 | `/api/v1/ai/builder/workspaces` 系列 | `ai:builder:use` | 真实通过 |
| 发送构建消息 | `POST /ai/builder/workspaces/{id}/messages` → 202 | `ai:builder:use` | 真实 queued；Worker 未消费 |
| Builder Run 详情/取消 | `GET/POST /ai/builder/runs/{id}` | `ai:builder:use` | 真实取消到 `cancelled` |
| Builder Run SSE | `GET /ai/builder/runs/{id}/events?project_id=&after=` | `ai:builder:use` | 真实 SSE 回放/终态；取消终态 |
| 资产列表/详情/版本/草稿/发布 | `/api/v1/ai/assets` 系列 | `ai:asset:read/write` | 真实保存、版本递增 |
| 模型资源 | `GET /api/v1/ai/resources?type=model_provider` | `ai:resource:read` | 当前项目无模型资源 |
| Capability 详情 | `GET /api/v1/ai/capabilities/{id}` | `ai:capability:read` | Plan 展示路径 |
| 质量策略 | `GET /api/v1/ai/eval/quality-policies` | `ai:quality:read` | Plan 展示路径 |
| Debug Run 详情/SSE | `/api/v1/ai/runs/{id}` | `ai:run:read` | 组件路径；无成功 Debug 证据 |

### 5.2 真实 E2E 记录

- 登录后通过真实 UI 新建 `真实创建验收 …` 工作空间；初始需求只预填，未自动发送。
- 打开 `真实构建工作空间`，真实读取 Agent 草稿；人工修改指令并保存，服务端新增草稿修订；`真实 Agent 草稿` 当前 v10。
- 发送 Builder 消息；服务端返回 `ABR-*` 并持久化用户消息；UI 建立 SSE；后端 Worker 未消费任务，Run 保持 queued。
- 通过 UI「停止」提交取消；服务端将 queued Run 置为 `cancelled`；SSE 终态与 Debug Console 均显示已取消。
- 真实重命名工作空间；真实归档新创建的工作空间；真实切换空项目后主工作空间不出现，切回后恢复。
- 真实结果：工作空间 `WSP-000004`、`WSP-000007`；资产 `AST-000004`；Builder Run `ABR-000006` 等均为 `cancelled`。
- **未执行**：真实模型调用、AI 创建资产、草稿 Debug 成功、Plan 生成、正式发布。

### 5.3 环境阻塞

- `verix-dev-worker-1` 容器 Up，但 Celery `inspect active` 无节点响应，近期无任务日志；Builder Run 无法被消费。
- 项目无 `model_provider` 资源，后端容器无 `LLM_API_KEY` / `VERIX_BUILDER_MODEL` 等模型凭据；即使 Worker 正常，真实 Builder 也会返回 `builder_unavailable`。
- 上述为环境/模型配置阻塞，不是前端伪造或绕过；需配置授权模型并恢复 Worker 后重跑真实 B03/B04/B06/B08。

## 6. 组件与文件

新增：
- `apps/frontend/src/modules/ai-hub/builder/builder-api.ts`
- `builder-stream.ts`、`use-run-stream.ts`、`active-run-storage.ts`、`builder-utils.ts`
- `my-workspaces-page.tsx`、`new-workspace-page.tsx`、`builder-studio-page.tsx`
- `components/asset-inspector.tsx`、`studio-conversation.tsx`、`studio-debug-console.tsx`、`studio-plan-drawer.tsx`、`project-picker.tsx`
- `builder-studio.module.css`、`builder-shared.module.css`
- `e2e/builder-studio.spec.ts`、`tests/builder-stream.test.ts`

复用：AI Hub 分组导航/壳、PageHeader、Surface、Button、Drawer、ConfirmDialog、StatusBadge、StatusPage、EmptyState、ErrorState、Skeleton、useFocusTrap、useApiResource、useDocumentTitle、ApiClient、AuthSession、V2 语义 Token。

未新增第三方依赖，未新增全局主题/壳，未修改后端接口或数据库结构。

## 7. 与确认 Demo 的视觉差异

- 原型 64px 全局轨 + 224px AI Hub 导航；生产沿用 V2 216/68px 全局侧栏与 196–216px AI Hub 本地导航。
- 1440px 下 Studio 内容宽约 904px；默认隐藏会话列，Build 为对话 + 工作集，Edit 扩大工作集，Debug 打开底部调试台；原型在宽屏常驻三列。
- 生产三列在更宽视口/手动打开会话时生效；390px 为单面板 + 会话覆盖层。
- 颜色全部映射 V2 语义 Token；保留青柠/信息蓝，不复制独立色板或玻璃效果。
- 没有 Demo 的模拟消息、固定输出、计时器、模拟 Plan、评审状态控制器。
- 计划抽屉只读真实 Plan；没有 Demo 的“保存模拟计划/模拟发布”；正式发布未提供假按钮。
- 编辑器按真实配置字段实现；Tool/Knowledge 和 Skill 文件完整编辑器明确只读/待 Page 05。

## 8. 测试结果

| 项 | 结果 |
|---|---|
| `pnpm check` | PASS（typecheck / lint / format / components / 112 对比度 / 旧色扫描） |
| 单元 | 27 files / 116 tests PASS |
| 构建 | PASS |
| Chromium 全量 | 93 PASS / 5 skip |
| Builder Chromium | 12 PASS +1 skip（真实 API skip 无 env） |
| Builder Firefox/WebKit | 24 PASS +2 skip |
| 真实 API E2E | 1 PASS（生产构建 + 真实后端；真实创建/保存/取消/重命名/归档/项目切换） |
| 视觉 | 43 PASS |
| axe | Studio 0 WCAG A/AA violations |
| 真实 AI 构建 | NOT RUN / BLOCKED（无模型、Worker 未消费） |
| 真实草稿 Debug | BLOCKED（后端无草稿调试接口；无模型） |
| 真实 Plan/发布 | BLOCKED（无 Builder 运行/Plan；未提供假发布） |
| 真实断网注入 | NOT RUN（重连代码路径已实现，未做网络故障注入） |

实际截图：

- [Dark 1440](../../artifacts/ai-hub/builder-studio-real-dark-1440.png)
- [Light 1440](../../artifacts/ai-hub/builder-studio-real-light-1440.png)
- [Debug 1440](../../artifacts/ai-hub/builder-studio-real-debug-1440.png)
- [Dark 1280](../../artifacts/ai-hub/builder-studio-real-dark-1280.png)
- [Dark 390](../../artifacts/ai-hub/builder-studio-real-dark-390.png)

## 9. 权限、安全与回归

- 路由 `ai:builder:use`；资产编辑 `ai:asset:write`；模型读取 `ai:resource:read`；质量读取 `ai:quality:read`；服务端最终裁决。
- 403/404/空/失败不互相替代；项目切换清理旧状态，SSE/请求随路由卸载中止，不取消后端 Run。
- 不展示明文凭据；模型资源只显示名称/模型；Skill 脚本只读，不提供执行入口；无任意 MCP 命令。
- 草稿保存前比对版本；服务端无 `expected_version`，冲突仍有竞态窗口，已在 UI 说明。
- 未保存切换保护、焦点/键盘、axe、390px 及 E2E 回归通过。
- Page 01 回归：全量 Chromium 93 PASS；Page 01 能力目录/执行仍按原限制 BLOCKED。

## 10. 剩余限制与依赖

- 真实 AI Builder：需授权模型资源/凭据与可消费 Worker；当前 BLOCKED。
- 草稿 Debug：后端未提供草稿调试接口；当前仅能观测 Builder/Debug Run，独立草稿 Debug BLOCKED。
- Plan 生成/发布：无独立 Plan 生成 API；Builder 无法运行；授权发布依赖 Page 03/后续页面；BLOCKED。
- 工作集加入资产：无公开接口；当前工作集资产只能由 Builder 工具产生；测试证据使用测试夹具关联真实资产。
- 六类资产完整编辑器：Agent/Prompt/Workflow/Skill 部分可用；Tool/Knowledge 和 Skill 文件完整编辑依赖 Page 05。
- Page 03 Capabilities、Page 04 Execution Studio、Page 05 Assets、Page 06 Resources、Page 07 Runs、Page 08 Quality、Page 09 Scene 均未交付。

## 11. 人工验收步骤

1. 使用 `operator` 登录 8080。
2. 打开 `/app/ai/workspaces`，确认真实工作空间列表、项目切换、新建/重命名/归档。
3. 打开 `Builder Studio 最终验收`，确认深/浅色、Build/Edit/Debug、工作集与 Agent 草稿。
4. 修改 Agent 指令并保存，确认版本递增；尝试冲突路径时确认本地输入保留。
5. 发送 Builder 消息，确认消息持久化、SSE 状态与取消请求；注意当前 Worker/模型未就绪，真实 AI 结果应显示未执行/阻塞，不得显示模拟成功。
6. 打开 Debug Console 查看真实 Run 的 Output/Trace/Validation/Events；当前证据为取消 Run。
7. 打开发布准备，确认无 Plan 时不伪造计划、不提供正式发布按钮；有真实 Plan 时只读展示。
8. 390px 切换会话/资产面板，确认无页面横向溢出。

## 12. Git 工作区

未执行 `git add`、commit、push、merge 或 deploy。

- 新增 Page 02 模块、E2E、单测、报告。
- 修改路由、AI Hub 导航、Page 01 构建入口/最近构建链接、OpenAPI 类型、视觉基线。
- 未触碰用户原有 `docs/ai-hub/batch-02-f/`、`poc/ai-hub/` 未提交文件。
- 验收数据已归属 `operator`；临时验收管理员已删除。Worker/模型环境问题保留，等待配置后复验。

完成 Page 02 后停止，等待人工验收；未启动 Page 03。
