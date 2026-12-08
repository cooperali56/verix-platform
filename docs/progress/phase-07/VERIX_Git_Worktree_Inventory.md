# VERIX Git 工作树盘点

日期：2026-12-08
仓库：`/Users/cooperali/mydata/code/verix-platform`
分支：`feat/frontend-v2`
HEAD：`777091379d65eda5d7b86d88f57d015ad008655d`
最近提交：`7770913 feat(settings): 建设个人设置与平台设置中心（Phase 05–06）`

## 1. 基线状态

| 项 | 实际值 |
|---|---|
| 暂存区 | 空（`git diff --cached` 无变更） |
| 未暂存 | 111 个已跟踪文件修改 + 1 个删除 |
| 未跟踪 | 57 个文件（含目录展开） |
| `git status --short` 条数 | 145（目录折叠） |
| `git status --porcelain -uall` 文件数 | **169** |
| tracked diff SHA-256 | `5cce9dd7fdfc96e71d262522df6d5ddb01bd12c7bbeb19b8c19a5765ae4928c4` |
| 未跟踪文件列表 SHA-256 | `989082a8e8ef56d558703187e7c93e3b906b77269f5b30690114d748bfdc2411` |
| 完整快照 SHA-256（tracked+untracked，快照时） | `80987b85e3b54a34bb3af5293fbcba40384e92be3c9a217bde288d025e4b7fc9` |
| 代码 diff SHA-256 | `699330894a027759530d46f13e5e2f39f2568891b1bdbfbd9e5a49d75d6c2fce` |
| 测试 diff SHA-256 | `6241bb0fcad6c938dea6200489f6e02abeaf870c2cf5316f7e0a4e00ab77359e` |

> 说明：Phase 07.0 报告中的“140”是当时 `git status --short` 的目录折叠条数，实际为 159 个文件；本报告在 Phase 07.0.1 最终报告写入后以 **169 个文件 / 145 条**为准。

## 2. 分类汇总

| 分类 | 文件数 | 说明 |
|---|---:|---|
| 1 已验收前端页面/功能 | 47 | auth/login/home/access/account/platform 源码 + 应用壳/共享 |
| 2 公共组件/主题/设计文档 | 18 | design-system 11 + docs/design 7 |
| 3 后端功能/接口 | 0 | 无后端变更 |
| 4 自动化测试/视觉基线 | 64 | 14 E2E、7 单测、42 修改基线、1 脚本 |
| 5 项目文档 | 40 | frontend-v2/progress/standards/architecture/root status |
| 6 临时/生成产物 | 0 | `artifacts/`、`dist/`、`node_modules/` 均被忽略 |
| 7 来源/用途不明确 | 0 | 未发现无法归属文件 |
| 8 敏感文件 | 0 | 未发现 `.env`/key/pem/credential；`tokens.css` 仅因 “key” 词命中 |

## 3. 依赖关系

```
C1 design-system/theme/tokens + design docs
  ├─> C2a auth/login/home
  ├─> C2b access
  ├─> C2c account
  ├─> C2d platform
  └─> C2e app-shell/shared
          └─> C4a tests/e2e
                └─> C4b darwin visual baselines
                      └─> C6 linux baselines (BLOCKED)
C5 docs（可独立，需在测试结果/代码冻结后定稿）
```

- C1 的组件/主题被所有页面依赖，必须先审查。
- C2a–e 依赖 C1；Access、Account、Platform 页面源码无互相 import。
- C4a 的 E2E 依赖 C1+C2；C4b 依赖 C4a 与最终视觉。
- C5 不构成运行依赖，但 Phase 07 报告数字需与最终测试同步。
- 当前无后端变更，因此没有 C3 批次。

## 4. 敏感信息与临时产物检查

- 未发现 `.env`、`.pem`、`.p12`、私钥、credential、password 文件。
- `apps/frontend/src/design-system/styles/tokens.css` 命中 “key” 是 CSS 变量名，不是密钥。
- 未跟踪文件仅源代码、测试、文档；生成物（`dist`、`artifacts`、`node_modules`）被 `.gitignore` 排除。
- 未发现必须立即隔离的敏感文件。

## 5. 全量文件分类

| 状态 | 文件 | 分类 | 风险 | 建议批次 |
|---|---|---|---|---|

| M | `CHANGELOG.md` | 5 文档 | 低 | C5 docs |
| M | `PROJECT_STATUS.md` | 5 文档 | 低 | C5 docs |
| M | `TASKS.md` | 5 文档 | 低 | C5 docs |
| M | `apps/frontend/e2e/home-real.spec.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/e2e/home-visual.spec.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/e2e/home.spec.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/e2e/login-real.spec.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/e2e/login-states.spec.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/e2e/login-visual.spec.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/e2e/login.spec.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/e2e/rbac-visual.spec.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/e2e/rbac.spec.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/e2e/settings-visual.spec.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/e2e/settings.spec.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/e2e/users-real.spec.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/e2e/users-visual.spec.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/e2e/users.spec.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/e2e/visual-baselines/darwin/design-playground-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/home-1440-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/home-1440-light.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/home-1920-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/home-1920-light.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/home-collapsed-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/home-empty-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/home-menu-open-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/home-mobile-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/home-tablet-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/login-desktop-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/login-desktop-light.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/login-mobile-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/login-mobile-light.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/permissions-1440-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/permissions-1440-light.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/permissions-detail-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/roles-1440-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/roles-1440-light.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/roles-create-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/settings-about-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/settings-access-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/settings-audit-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/settings-health-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/settings-personal-1440-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/settings-personal-1440-light.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/settings-preferences-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/settings-schedule-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/settings-security-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/settings-sessions-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/settings-system-1440-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/settings-system-1440-light.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/settings-tasks-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/users-1440-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/users-1440-light.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/users-collapsed-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/users-confirm-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/users-create-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/users-detail-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/users-edit-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/users-empty-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/e2e/visual-baselines/darwin/users-mobile-dark.png` | 4 测试/视觉基线 | 高 | C4b darwin visual |
| M | `apps/frontend/index.html` | 1 前端应用壳/共享 | 中 | C2e app-shell/shared |
| M | `apps/frontend/src/app/router.tsx` | 1 前端应用壳/共享 | 中 | C2e app-shell/shared |
| M | `apps/frontend/src/design-system/components/data-table.module.css` | 2 公共组件/主题 | 高 | C1 design-system |
| M | `apps/frontend/src/design-system/components/data-table.tsx` | 2 公共组件/主题 | 高 | C1 design-system |
| M | `apps/frontend/src/design-system/components/form-field.module.css` | 2 公共组件/主题 | 高 | C1 design-system |
| M | `apps/frontend/src/design-system/components/form-field.tsx` | 2 公共组件/主题 | 高 | C1 design-system |
| M | `apps/frontend/src/design-system/index.ts` | 2 公共组件/主题 | 高 | C1 design-system |
| M | `apps/frontend/src/design-system/styles/tokens.css` | 2 公共组件/主题 | 高 | C1 design-system |
| M | `apps/frontend/src/design-system/theme.tsx` | 2 公共组件/主题 | 高 | C1 design-system |
| M | `apps/frontend/src/layouts/app-shell/app-shell.module.css` | 1 前端应用壳/共享 | 中 | C2e app-shell/shared |
| M | `apps/frontend/src/layouts/app-shell/app-shell.tsx` | 1 前端应用壳/共享 | 中 | C2e app-shell/shared |
| M | `apps/frontend/src/layouts/app-shell/navigation.ts` | 1 前端应用壳/共享 | 中 | C2e app-shell/shared |
| M | `apps/frontend/src/layouts/app-shell/recent-visits.ts` | 1 前端应用壳/共享 | 中 | C2e app-shell/shared |
| M | `apps/frontend/src/layouts/app-shell/sidebar.tsx` | 1 前端应用壳/共享 | 中 | C2e app-shell/shared |
| M | `apps/frontend/src/layouts/auth-layout/auth-layout.module.css` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| M | `apps/frontend/src/layouts/auth-layout/auth-layout.tsx` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| M | `apps/frontend/src/modules/account/account-settings-page.module.css` | 1 前端页面/功能 | 中 | C2c account |
| M | `apps/frontend/src/modules/account/account-settings-page.tsx` | 1 前端页面/功能 | 中 | C2c account |
| M | `apps/frontend/src/modules/account/api.ts` | 1 前端页面/功能 | 中 | C2c account |
| M | `apps/frontend/src/modules/home/api.ts` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| M | `apps/frontend/src/modules/home/home-page.module.css` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| M | `apps/frontend/src/modules/home/home-page.tsx` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| M | `apps/frontend/src/modules/permissions/permissions-page.module.css` | 1 前端页面/功能 | 中 | C2b access |
| M | `apps/frontend/src/modules/permissions/permissions-page.tsx` | 1 前端页面/功能 | 中 | C2b access |
| M | `apps/frontend/src/modules/platform/about-page.tsx` | 1 前端页面/功能 | 中 | C2d platform |
| M | `apps/frontend/src/modules/platform/audit-page.tsx` | 1 前端页面/功能 | 中 | C2d platform |
| M | `apps/frontend/src/modules/platform/config-section.tsx` | 1 前端页面/功能 | 中 | C2d platform |
| M | `apps/frontend/src/modules/platform/health-page.tsx` | 1 前端页面/功能 | 中 | C2d platform |
| D | `apps/frontend/src/modules/platform/platform-layout.tsx` | 1 前端页面/功能 | 中 | C2d platform |
| M | `apps/frontend/src/modules/platform/platform-settings.module.css` | 1 前端页面/功能 | 中 | C2d platform |
| M | `apps/frontend/src/modules/platform/schedule-page.tsx` | 1 前端页面/功能 | 中 | C2d platform |
| M | `apps/frontend/src/modules/platform/tasks-page.tsx` | 1 前端页面/功能 | 中 | C2d platform |
| M | `apps/frontend/src/modules/roles/roles-page.module.css` | 1 前端页面/功能 | 中 | C2b access |
| M | `apps/frontend/src/modules/roles/roles-page.tsx` | 1 前端页面/功能 | 中 | C2b access |
| M | `apps/frontend/src/modules/users/user-management-page.module.css` | 1 前端页面/功能 | 中 | C2b access |
| M | `apps/frontend/src/modules/users/user-management-page.tsx` | 1 前端页面/功能 | 中 | C2b access |
| M | `apps/frontend/src/pages/login-page/login-page.module.css` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| M | `apps/frontend/src/pages/login-page/login-page.tsx` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| M | `apps/frontend/tests/home-page.test.tsx` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/tests/login-page.test.tsx` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/tests/navigation.test.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `apps/frontend/tests/setup.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| M | `docs/architecture/01-TECH-STACK.md` | 5 文档 | 低 | C5 docs |
| M | `docs/design/COMPONENTS.md` | 2 设计文档/资产 | 中 | C1 design-system |
| M | `docs/design/COMPONENT_REGISTRY.md` | 2 设计文档/资产 | 中 | C1 design-system |
| M | `docs/design/DESIGN_SYSTEM.md` | 2 设计文档/资产 | 中 | C1 design-system |
| M | `docs/design/FRONTEND-V2-COLOR-SYSTEM.md` | 2 设计文档/资产 | 中 | C1 design-system |
| M | `docs/design/FRONTEND-V2-COMPONENTS.md` | 2 设计文档/资产 | 中 | C1 design-system |
| M | `docs/design/FRONTEND_ARCHITECTURE.md` | 2 设计文档/资产 | 中 | C1 design-system |
| M | `docs/design/frontend-v2-components.json` | 2 设计文档/资产 | 中 | C1 design-system |
| M | `docs/progress/settings-capability-matrix.md` | 5 文档 | 低 | C5 docs |
| M | `docs/standards/04-FRONTEND-STANDARD.md` | 5 文档 | 低 | C5 docs |
| M | `scripts/check-frontend-contrast.py` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| ?? | `apps/frontend/src/design-system/components/brand-mark.module.css` | 2 公共组件/主题 | 高 | C1 design-system |
| ?? | `apps/frontend/src/design-system/components/brand-mark.tsx` | 2 公共组件/主题 | 高 | C1 design-system |
| ?? | `apps/frontend/src/design-system/components/command-palette.module.css` | 2 公共组件/主题 | 高 | C1 design-system |
| ?? | `apps/frontend/src/design-system/components/command-palette.tsx` | 2 公共组件/主题 | 高 | C1 design-system |
| ?? | `apps/frontend/src/modules/access/access-inspector.module.css` | 1 前端页面/功能 | 中 | C2b access |
| ?? | `apps/frontend/src/modules/access/access-workspace-page.tsx` | 1 前端页面/功能 | 中 | C2b access |
| ?? | `apps/frontend/src/modules/access/access-workspace.module.css` | 1 前端页面/功能 | 中 | C2b access |
| ?? | `apps/frontend/src/modules/home/activity-card.tsx` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| ?? | `apps/frontend/src/modules/home/activity-labels.ts` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| ?? | `apps/frontend/src/modules/home/health-card.tsx` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| ?? | `apps/frontend/src/modules/home/home-links.ts` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| ?? | `apps/frontend/src/modules/home/overview-card.tsx` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| ?? | `apps/frontend/src/modules/home/quick-access.tsx` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| ?? | `apps/frontend/src/modules/home/task-activity-chart.tsx` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| ?? | `apps/frontend/src/modules/platform/system-console-layout.tsx` | 1 前端页面/功能 | 中 | C2d platform |
| ?? | `apps/frontend/src/pages/login-page/help-dialog.module.css` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| ?? | `apps/frontend/src/pages/login-page/help-dialog.tsx` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| ?? | `apps/frontend/src/pages/login-page/orbit-visual.module.css` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| ?? | `apps/frontend/src/pages/login-page/orbit-visual.tsx` | 1 前端页面/功能 | 中 | C2a auth/home/login |
| ?? | `apps/frontend/src/shared/lib/session-state.ts` | 1 前端应用壳/共享 | 中 | C2e app-shell/shared |
| ?? | `apps/frontend/tests/brand-mark.test.tsx` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| ?? | `apps/frontend/tests/command-palette.test.tsx` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| ?? | `apps/frontend/tests/recent-visits.test.ts` | 4 测试/视觉基线 | 中 | C4a tests/e2e |
| ?? | `docs/frontend-v2/00_CLEANUP.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/frontend-v2/01_DESIGN_SYSTEM.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/frontend-v2/02_ARCHITECTURE.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/frontend-v2/03_LOGIN.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/frontend-v2/04_HOME.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/frontend-v2/05_QUALITY_GATE.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/frontend-v2/06_ACCESS.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/frontend-v2/07_PERSONAL.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/frontend-v2/08_SYSTEM.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/frontend-v2/AGENTS.frontend.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/frontend-v2/CODEX_START.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/frontend-v2/README.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/access-capability-matrix.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/home-capability-matrix.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/orbit-access-01.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/orbit-deepblack-01.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/orbit-home-01.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/orbit-login-01.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/orbit-personal-01.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/orbit-system-01.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/personal-settings-capability-matrix.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/phase-07/VERIX_Backend_Capability_Coverage.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/phase-07/VERIX_Git_Commit_Plan.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/phase-07/VERIX_Git_Worktree_Inventory.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/phase-07/VERIX_Global_Interaction_Matrix.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/phase-07/VERIX_Global_State_Matrix.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/phase-07/VERIX_Linux_Visual_Baseline_Report.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/phase-07/VERIX_ORBIT_Component_Inventory.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/phase-07/VERIX_Phase0701_Engineering_Baseline.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/phase-07/VERIX_Phase07_Backlog.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/phase-07/VERIX_Platform_Foundation_Audit.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/phase-07/VERIX_Test_Baseline_Report.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/system-settings-capability-matrix.md` | 5 文档 | 低 | C5 docs |
| ?? | `docs/progress/phase-07/VERIX_Phase0701_Finalization_Report.md` | 5 文档 | 低 | C5 docs |

## 6. 风险与人工确认

| 风险 | 说明 | 等级 |
|---|---|---|
| 代码与视觉耦合 | 42 张 darwin 基线已被本次页面/主题工作修改；与源码一起提交才可复现 | 高 |
| 大范围页面变更 | 47 个页面/壳文件未提交；无法按功能回滚 | 中 |
| 删除文件 | `platform-layout.tsx` 删除；无残留 import，但需确认新 SystemConsoleLayout 已接管全部路由 | 中 |
| 文档数量 | 39 个项目文档变更/新增，含 Phase 07 报告与事实修正；需确认提交粒度 | 低 |
| 无后端变更 | 本批不含后端代码，后端接口/权限问题仅记录，不在本批修 | 低 |
| Linux 视觉 | 无 Linux 基线；C6 待真实 Ubuntu 环境 | 高 |
| 无提交授权 | 当前未执行 commit/push；以下计划需人工确认 | 高（流程） |

## 7. 当前结论

- 168 个文件全部已分类，0 个“不明确”，0 个敏感文件。
- 没有工作树丢失；未执行 reset/clean/覆盖。
- 提交计划见 [VERIX_Git_Commit_Plan.md](VERIX_Git_Commit_Plan.md)。
- 在人工授权前，不执行 `git add`/`commit`/`push`。

