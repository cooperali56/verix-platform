# VERIX Phase 07.0.1 — Engineering Baseline

日期：2026-12-08
性质：工程基线治理；不进入 07.0.2、不重构页面、不升级公共组件、不开发业务功能。
输入：Phase 07.0 六份报告；当前真实工作树。

## 1. 执行结论

| Task | 结果 | 说明 |
|---|---|---|
| A 工作树治理 | **完成分类** | 当前工作树全部文件已分类；无敏感/来源不明文件；提交计划已形成，未提交 |
| B Linux 视觉基线 | **BLOCKED** | 无法获得 Ubuntu 24.04 x86_64 + Playwright 浏览器等效环境；未生成/复制 Linux 基线 |
| C 可复现测试基线 | **完成可执行部分** | 前端/后端静态、单测、Chromium、设置跨浏览器、视觉（macOS）、构建、覆盖率已记录；Linux 视觉/真实集成/安全扫描未执行 |
| D 技术文档基线 | **完成事实纠正** | 技术栈、组件数量、ModuleTabs 状态、Toast 导出等文档已按代码校正 |

未修改业务逻辑、认证授权、后端接口、正式页面布局或公共组件行为；未新增依赖；未提交/推送。

## 2. Task A — 工作树

- 分支 `feat/frontend-v2`，HEAD `7770913...`，暂存区为空。
- `git status --short` 140 条（目录折叠），`-uall` 展开 **159 个文件**（Phase 07.0 基线时）；本批新增/修改盘点与文档后为 **169 个文件 / 145 条**（见 [Inventory](VERIX_Git_Worktree_Inventory.md)）。
- 分类：前端页面/壳 47、设计系统/设计文档 18、测试/视觉/脚本 64、文档 40（最终计数以 Inventory 为准）；后端 0、临时/生成 0、来源不明 0、敏感 0。
- 已检查：`.env`/key/pem/credential 无；`tokens.css` 的 “key” 是变量名；`artifacts/dist/node_modules` 被忽略。
- 未执行 `git add .`、`commit`、`push`、`reset`、`clean`、强制覆盖。
- 提交计划：[VERIX_Git_Commit_Plan.md](VERIX_Git_Commit_Plan.md)；提交需要人工授权。

## 3. Task B — Linux 视觉

状态：**BLOCKED**。详见 [VERIX_Linux_Visual_Baseline_Report.md](VERIX_Linux_Visual_Baseline_Report.md)。

- 现有 43 张视觉基线全部在 `e2e/visual-baselines/darwin/`；配置按 `{platform}` 查找。
- CI 目标 Ubuntu 24.04 x86_64；本机 dev 容器为 Debian 13 arm64，不满足 CI 等效要求。
- 尝试 `mcr.microsoft.com/playwright:v1.64.0-noble`（linux/amd64）未在可接受时间内产出镜像；在 Debian 容器执行 `playwright install chromium` 未下载到浏览器 payload；均已停止。
- 未复制 macOS 基线、未生成 Linux PNG、未放宽阈值、未自动接受差异。
- Linux 基线生成/审查需在真实 Ubuntu 24.04 x86_64 + Node 26.13.1 + Playwright 1.64.0 环境完成；在此之前 CI 视觉门禁保持 BLOCKED。

## 4. Task C — 测试基线

详见 [VERIX_Test_Baseline_Report.md](VERIX_Test_Baseline_Report.md)。

- 代码状态：分支/HEAD/工作树/源码与测试 SHA-256 已记录。
- macOS 本机（Node 24.21.0）：tsc、ESLint、Prettier、组件 39/5、对比度 112、旧色板通过；Vitest 20 文件/97 项；Chromium 69 通过/3 跳过；设置 Firefox+WebKit 30 通过；视觉 darwin 43 通过；构建 543.60 kB JS/156.28 kB CSS；覆盖率 43.72% lines/41.97% statements。
- Linux 容器（Debian 13 arm64，Node 26.13.1）：tsc、ESLint、Prettier、Vitest 97、Vite build 通过；无浏览器，视觉不可执行。
- 后端：Ruff/format/Pyright/Import Linter 通过；Pytest 33；覆盖率 57%。
- 3 个跳过：真实登录、真实首页项目、真实用户创建；原因是缺 `VERIX_E2E_URL` + 真实凭据/种子栈。计划在 07.5/07.6 的 CI integration 恢复。
- 未执行不可标记为通过：Linux 视觉、完整三浏览器、真实账号/服务集成、Gitleaks/Trivy/pip-audit/pnpm audit、迁移检查、OpenAPI 类型再生差异、Storybook。

## 5. Task D — 技术文档

已按代码事实纠正（只改文档，不改代码）：

| 文件 | 修正 |
|---|---|
| `docs/architecture/01-TECH-STACK.md` | 前端改为 React 19/Vite 8/TS 5.9/CSS Modules/React Router/Fetch/Context/Vitest/Playwright；明确未引入 Tailwind/shadcn/TanStack/Zustand/Axios/i18next/Storybook/MSW；后端 Authlib 改为 PyJWT/pwdlib；测试依赖按实际 |
| `docs/design/DESIGN_SYSTEM.md` | 37/4 → **39/5**；标注 ModuleTabs/ModuleLayout 仅测试使用、6 个孤儿组件；管理页模式标注历史登记 |
| `docs/design/COMPONENT_REGISTRY.md` | 37/4 → **39/5**；ModuleTabs/ModuleLayout 标注仅测试使用 |
| `docs/design/FRONTEND_ARCHITECTURE.md` | 生产路由不再声称使用 ModuleTabs/ModuleLayout；改为 Access/System Console 页面级分类 |
| `docs/design/FRONTEND-V2-COMPONENTS.md` | ModuleTabs/ModuleLayout 标注“当前仅测试使用” |
| `docs/design/COMPONENTS.md` | Sonner Toaster → 自建 `ToastProvider/useToast` |
| `docs/standards/04-FRONTEND-STANDARD.md` | 导航/ModuleTabs 描述改为实际 AccessWorkspace 页面级导航；保留组件不删除 |
| `docs/progress/phase-07/VERIX_Platform_Foundation_Audit.md` | 140 条 → 159 个文件（status 折叠说明） |

未删除 ModuleTabs/ModuleLayout 或任何公共组件；未新增依赖。

## 6. 本批实际改动

- 新增 6 份 Phase 07.0.1 报告（本文件、Git Inventory、Commit Plan、Linux Visual、Test Baseline、Finalization）。
- 修改 Phase 07.0 报告文件计数说明。
- 修改上述 8 个事实性设计/架构/标准文档。
- 未修改 `apps/frontend/src`、`apps/backend`、`apps/frontend/e2e`、`tests`、`playwright.config.ts`、CI workflow、视觉基线。
- 未新增/删除依赖、未修改认证、权限、接口或页面。

## 7. 阻塞/待人工确认

| 事项 | 状态 | 需要的决定/动作 |
|---|---|---|
| Linux 视觉基线 | BLOCKED | 提供 Ubuntu 24.04 x86_64 CI 等效环境，安装 Playwright 1.64.0 浏览器，运行视觉并人工审查 `linux/` 差异 |
| 提交/推送 | 未授权 | 按 Commit Plan 审核批次；授权后才执行 |
| macOS 42 张基线变更 | 未提交 | 确认属于本次已验收视觉；逐张审查 |
| Node 版本偏差 | 未解决 | 本机 Node 24.21.0，`.nvmrc` 26.13.1；CI 以 26.13.1 为准 |
| 真实账号/服务 | 未验证 | 07.5/07.6 用隔离 Compose 运行 real specs 与 integration probes |
| 安全扫描 | 未验证 | 07.6 执行 `scripts/quality/security.sh` |
| 技术文档修正 | 已完成 | 仅事实性文档；无行为变更 |

## 8. 验收对照

| 条件 | 结果 |
|---|---|
| 全部工作树变更分类 | 完成（最终 Inventory 全量表） |
| 明确可审查提交计划 | 完成（Commit Plan，未执行） |
| 已有修改未丢失 | 完成；无 reset/clean/覆盖 |
| Linux 基线来源真实/环境可复现 | **未完成（BLOCKED）**；未伪造 |
| macOS 基线保持有效 | 43 通过；42 修改未提交 |
| CI 平台路径匹配 | **未完成**；只有 darwin |
| 测试结果与代码状态关联 | 完成（分支/HEAD/工作树/SHA-256） |
| 跳过/失败有记录 | 完成（3 个环境性 skip；无失败） |
| 技术栈文档一致 | 完成（已按代码校正） |
| 已验收页面/业务未修改 | 完成（本批未改代码） |

## 9. 停止点

本批在 Task A/C/D 完成、Task B BLOCKED 处停止。未进入 Phase 07.0.2，未提交/推送，等待人工授权与环境决策。
