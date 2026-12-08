# VERIX Git 提交计划（待授权）

日期：2026-12-08
依据：[VERIX_Git_Worktree_Inventory.md](VERIX_Git_Worktree_Inventory.md)
分支：`feat/frontend-v2`；HEAD：`7770913`
状态：**计划，未执行 `git add`/`commit`/`push`**。

## 1. 原则

1. 禁止 `git add .`、`git add -A`；每个批次使用明确文件清单。
2. 不执行 `reset --hard`、`clean`、强制覆盖、force push。
3. 不把基线截图与源码混为“一键更新”；视觉基线单独审查/提交。
4. 每个批次提交前执行对应静态/测试；不通过不提交。
5. 未授权前不提交；本文件只提供可审查计划。
6. 不修改后端、认证授权规则、正式页面布局/组件行为（本批无后端变更）。

## 2. 建议提交批次

| 批次 | 内容 | 文件数 | 依赖 | 建议提交信息 | 提交前检查 |
|---|---|---:|---|---|---|
| C1 | 设计系统/主题/设计文档 | 18 | 无 | `feat(orbit): 完善设计系统与主题资产` | tsc/eslint/prettier、components check、contrast/colors |
| C2a | 登录/首页/home 模块 | 18 | C1 | `feat(home): 完善登录与首页工作空间` | tsc/eslint、Login/Home 单测、相关 E2E |
| C2b | 用户与权限统一工作区 | 9 | C1 | `feat(access): 统一用户角色权限工作区` | Access 单测/E2E、RBAC E2E |
| C2c | 个人设置 | 3 | C1 | `feat(account): 完成个人设置工作区` | Account 单测/E2E、主题测试 |
| C2d | 系统设置/System Console | 9 | C1 | `feat(platform): 完成系统设置中心` | Settings 单测/E2E、权限/配置 409 |
| C2e | App Shell/共享能力 | 8 | C1 | `feat(shell): 完善导航与共享客户端能力` | AppShell/导航/最近访问/权限/API 单测 |
| C4a | 单元/E2E 源码与质量脚本 | 22 | C1+C2 | `test(e2e): 补齐页面回归与无障碍检查` | Vitest、Chromium E2E、ESLint |
| C4b | macOS 视觉基线 | 42 | C4a | `test(visual): 更新 macOS 视觉基线` | 视觉 43 通过且差异已审查 |
| C5 | 项目文档/状态/Phase 07 报告 | 40 | 代码+测试 | `docs: 更新前端基线与 Phase 07 盘点` | 文档链接/事实核对 |
| C6 | Linux 视觉基线（待生成） | 43 预期 | C4b + Linux runner | `test(visual): 添加 Linux 视觉基线` | Linux 环境 43 通过；与 macOS 差异审查 |

> C4a 的 22 = 14 个 `e2e/*.spec.ts` + 7 个 `tests/*` + `scripts/check-frontend-contrast.py`；C4b 的 42 张是本次修改的 darwin PNG（第 43 张未修改，不提交）。若希望“测试源码”与“视觉基线”拆开，使用 C4a/C4b；不建议把 42 张 PNG 混入 C4a。
> C6 只有在真实 Ubuntu CI 等效环境生成并人工审查后才存在；不得复制 macOS。

## 3. 精确加入方式（示例，不执行）

禁止 `git add .`。按清单/批次加入，例如：

```sh
# C1 示例：先审查，再明确加入
git add apps/frontend/src/design-system \
  docs/design/DESIGN_SYSTEM.md \
  docs/design/FRONTEND_ARCHITECTURE.md \
  docs/design/COMPONENT_REGISTRY.md \
  docs/design/FRONTEND-V2-COMPONENTS.md \
  docs/design/frontend-v2-components.json

# C2d 示例
git add apps/frontend/src/modules/platform/system-console-layout.tsx \
  apps/frontend/src/modules/platform/platform-settings.module.css \
  apps/frontend/src/modules/platform/health-page.tsx \
  apps/frontend/src/modules/platform/about-page.tsx \
  apps/frontend/src/modules/platform/audit-page.tsx \
  apps/frontend/src/modules/platform/tasks-page.tsx \
  apps/frontend/src/modules/platform/schedule-page.tsx \
  apps/frontend/src/modules/platform/config-section.tsx \
  apps/frontend/src/modules/platform/api.ts
```

实际执行前用 `git diff -- <paths>` 和 `git diff --cached --stat` 二次确认；`platform-layout.tsx` 的删除需单独确认无 import 残留（已检查无引用）。

## 4. 依赖与顺序

```
C1
 ├─ C2a
 ├─ C2b
 ├─ C2c
 ├─ C2d
 └─ C2e
      └─ C4a tests/e2e
            └─ C4b darwin baselines
                  └─ C6 linux baselines (pending)
C5 docs 可在 C2 后开始，但最终事实/数字需在 C4 后冻结
```

- 不建议先提交 C4b 基线再改 C1/C2；会导致基线代表旧 UI。
- 不建议把 C1 与 C2 合并为单一大提交；当前页面/组件范围仍可审查拆分。
- C2a–e 任一批次可视化依赖 C1；若某批未合并，回滚需整批 revert，不要跨批 cherry-pick 半成品。
- C5 的 Phase 07 报告引用测试结果；测试状态变化时需同步更新，不提交过期数字。

## 5. 批次门禁

### C1
```sh
cd apps/frontend
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint .
node_modules/.bin/prettier --check .
python3 ../../scripts/check-frontend-v2-components.py
python3 ../../scripts/check-frontend-contrast.py
python3 ../../scripts/check-frontend-legacy-colors.py
```

### C2a–e
```sh
cd apps/frontend
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint .
node_modules/.bin/vitest run
# 对应页面 E2E（外部服务/端口另配）
```

### C4a
```sh
cd apps/frontend
node_modules/.bin/vitest run
VERIX_E2E_URL=http://127.0.0.1:8080 node_modules/.bin/playwright test --project=chromium
```

### C4b
```sh
VERIX_E2E_URL=http://127.0.0.1:8080 node_modules/.bin/playwright test --project=visual
```
必须逐张审查差异；不得为了通过而调大 `maxDiffPixelRatio`。

### C6
在 Ubuntu 24.04 + Node 26.13.1 + Playwright 1.64.0 的 CI 等效环境生成：
```sh
cd apps/frontend
pnpm exec playwright test --project=visual
```
不得复制 darwin 图；必须有 Linux 差异报告。

## 6. 人工确认清单

- [ ] 确认提交拆分粒度（C1/C2a–e/C4a/C4b/C5 是否按此执行）。
- [ ] 确认 42 张 macOS 基线变更是本次已验收视觉的一部分。
- [ ] 确认 `platform-layout.tsx` 删除由 `SystemConsoleLayout` 完全替代。
- [ ] 确认 Phase 07 文档与状态文件是否随本批提交。
- [ ] 确认是否授权在取得 Linux 基线前先提交代码+macOS 基线。
- [ ] 确认提交/推送目标分支与是否创建 PR。
- [ ] 确认 159 个文件无敏感信息（本报告检查为 0）。
- [ ] 授权后才执行 commit/push；本批不自动提交。

## 7. 当前状态

- 未执行 `git add`/`commit`/`push`。
- 未执行 reset/clean/覆盖/强制操作。
- 工作树完整保留；后续执行需用户明确授权。
