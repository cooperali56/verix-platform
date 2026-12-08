# VERIX 可复现测试基线报告

日期：2026-12-08
范围：当前工作树的前端/后端静态检查、单元、E2E、视觉、构建、覆盖率与环境记录。
原则：未执行的不标记通过；不删除测试、不降低覆盖率门槛、不放大视觉阈值。

## 1. 代码状态

| 项 | 值 |
|---|---|
| 分支 | `feat/frontend-v2` |
| HEAD | `777091379d65eda5d7b86d88f57d015ad008655d` |
| 最近提交 | `7770913 feat(settings): 建设个人设置与平台设置中心（Phase 05–06）` |
| 暂存区 | 空 |
| 工作树 | 未提交；Phase 07.0 时 159 文件，加入本批报告/文档后为当前 169 文件（`git status -uall`，145 条折叠） |
| 代码 diff SHA-256 | `699330894a027759530d46f13e5e2f39f2568891b1bdbfbd9e5a49d75d6c2fce`（`git diff --binary -- apps/frontend scripts`） |
| 未跟踪代码 SHA-256 | `318b6be4e5858a2c343483b72c7a283ed37080a7fc4f5b3db56fe235f016da9c`（`apps/frontend`/`scripts` 未跟踪文件 hash 汇总） |
| 测试 diff SHA-256 | `6241bb0fcad6c938dea6200489f6e02abeaf870c2cf5316f7e0a4e00ab77359e`（测试/视觉配置） |

> 说明：本批仅增加/修改文档，不改动运行时代码；用上述源码/测试 hash 关联结果。最终工作树哈希会随报告文件增加而变化，代码 hash 只覆盖 `apps/frontend`/`scripts`，不覆盖 `docs`。

## 2. 环境

| 项 | macOS 本机（实际执行） | Linux 容器（补充） | CI 目标 |
|---|---|---|---|
| OS | macOS 27.0.1 arm64 | Debian GNU/Linux 13 arm64 | Ubuntu 24.04 x86_64 |
| Node | **24.21.0** | **26.13.1** | `.nvmrc` 26.13.1 |
| pnpm | 11.1.3 | 11.1.3 | 11.1.3 |
| Python | 3.12.x（venv） | — | 3.12.16 |
| Playwright | 1.64.0 | 未安装浏览器 | 1.64.0 |
| Chromium | Playwright 1248（mac） | 无 | 由 Playwright install |
| 锁文件 | `pnpm-lock.yaml`（2724 行）、`uv.lock`（1491 行） | 同仓库 | 同仓库 |
| 浏览器 | Chromium/Firefox/WebKit（mac 缓存） | 无 | `--with-deps` |

> **环境偏差**：本机 Node 24.21.0 与 `.nvmrc` 26.13.1 不一致；此结果不能替代 CI Node 26。Linux 容器使用 Node 26.13.1 完成静态/单测/构建，但不是 Ubuntu CI，且无浏览器，不能替代 Linux 视觉。

## 3. 执行结果

| 检查 | 命令 | 结果 | 证据 |
|---|---|---|---|
| 前端类型 | `tsc --noEmit` | 通过 | 本机 + Linux 容器 |
| 前端 Lint | `eslint .` | 通过 | 本机 + Linux 容器 |
| 格式 | `prettier --check .` | 通过 | 本机 |
| 组件登记 | `check-frontend-v2-components.py` | 39 组件 / 5 布局 | 本机 |
| 色彩对比度 | `check-frontend-contrast.py` | 112 组通过 | 本机 |
| 旧色板 | `check-frontend-legacy-colors.py` | 通过 | 本机 |
| 单元测试 | `vitest run` | 20 文件 / **97 passed** | 本机 + Linux 容器 |
| 前端覆盖率 | `vitest run --coverage` | statements **41.97%**、branches **37.51%**、functions **40.29%**、lines **43.72%** | `artifacts/frontend/coverage` |
| 生产构建 | `vite build` | 通过；JS 543.60 kB / gzip 162.16 kB；CSS 156.28 kB / gzip 23.58 kB | 本机 + Linux 容器 |
| Chromium 全量 | `playwright test --project=chromium` | **69 passed / 3 skipped** | 本机 8080 |
| 设置跨浏览器 | `settings.spec.ts` Firefox+WebKit | **30 passed** | 本机 8080 |
| 视觉（darwin） | `playwright test --project=visual` | **43 passed** | `e2e/visual-baselines/darwin/` |
| 视觉（Linux） | 无可用浏览器 | **BLOCKED** | 见 Linux 报告 |
| 后端 Ruff | `ruff check .` | 通过 | backend |
| 后端格式 | `ruff format --check .` | 97 files formatted | backend |
| 后端类型 | `pyright --pythonpath .venv/bin/python` | 0 errors | backend |
| Import Linter | `lint-imports --no-cache` | 12 contracts kept | backend |
| 后端测试 | `pytest -q` | **33 passed** | backend |
| 后端覆盖率 | `pytest --cov=verix` | **57%** line（3027 statements / 1722 covered） | backend |

### 前端构建体积

- JS 543.60 kB / gzip 162.16 kB（单 chunk，>500 kB 警告）
- CSS 156.28 kB / gzip 23.58 kB
- `dist` 692K
- 未修改构建配置、未拆包（不属于本批目标）。

## 4. 3 个 Chromium 跳过用例

| 文件 | 用例 | 原因 | 影响 | 后续 |
|---|---|---|---|---|
| `e2e/login-real.spec.ts` | 真实登录/会话恢复/退出/错误凭证 | 缺 `VERIX_E2E_URL` + `VERIX_REAL_AUTH_USER` + `VERIX_REAL_AUTH_PASSWORD` | 真实账号/refresh/CSRF 链路未在本次验证 | 07.5/07.6 在隔离 Compose 创建 fixture 后运行 |
| `e2e/home-real.spec.ts` | 真实项目创建/首页数据 | 同上 | 真实项目数据与首页计数未验证 | 同上；项目为业务边界 |
| `e2e/users-real.spec.ts` | 真实用户创建/一次性凭据激活 | 同上 + 管理员凭据 | 真实用户/RBAC 写链路未验证 | 同上 |

- 这些是**环境性跳过**，不是测试删除；CI 的 `scripts/quality/ci.sh` 会创建测试凭据并运行对应 real specs。
- 本次没有执行 `ci-integration`，所以不能把 3 个 skip 解释为真实链路通过。
- 影响范围：登录真实会话、真实项目首页、用户创建/激活；不影响 fixture E2E 的页面布局/交互结果。

## 5. 未执行/未验证

- Linux 视觉回归（BLOCKED；见 [Linux 报告](VERIX_Linux_Visual_Baseline_Report.md)）。
- 完整三浏览器全量 E2E（本次仅 Chromium 全量 + 设置 Firefox/WebKit）。
- 真实账号/真实 PostgreSQL/Redis/RabbitMQ/网关集成探针（`scripts/quality/ci.sh`）。
- Gitleaks/Trivy/pip-audit/pnpm audit（`scripts/quality/security.sh`）。
- Alembic 空库迁移/漂移检查、OpenAPI 类型再生差异（`api-check`）。
- Storybook 构建（当前无 Storybook 依赖）。
- 性能 profiling（仅保留历史 LCP/CLS/请求数 artifact；本批未重新做全站 profile）。

## 6. 复现命令

```sh
cd apps/frontend
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint .
node_modules/.bin/prettier --check .
python3 ../../scripts/check-frontend-v2-components.py
python3 ../../scripts/check-frontend-contrast.py
python3 ../../scripts/check-frontend-legacy-colors.py
node_modules/.bin/vitest run --coverage
node_modules/.bin/vite build

# E2E（需可控后端；当前 8080）
VERIX_E2E_URL=http://127.0.0.1:8080 node_modules/.bin/playwright test --project=chromium
VERIX_E2E_URL=http://127.0.0.1:8080 node_modules/.bin/playwright test e2e/settings.spec.ts --project=firefox --project=webkit
VERIX_E2E_URL=http://127.0.0.1:8080 node_modules/.bin/playwright test --project=visual
```

```sh
cd apps/backend
../../.venv/bin/ruff check .
../../.venv/bin/ruff format --check .
../../.venv/bin/pyright --pythonpath ../../.venv/bin/python
../../.venv/bin/lint-imports --no-cache
../../.venv/bin/pytest -q --cov=verix --cov-report=term
```

## 7. 结论

- 当前代码状态可复现出：97 单元、33 后端、69 Chromium、30 设置跨浏览器、43 macOS 视觉；静态/构建/覆盖率数据已记录。
- 不可复现/未验证：Linux 视觉、全量三浏览器、真实账号/服务集成、安全扫描、迁移/OpenAPI 差异。
- 未改变任何测试断言、未删除用例、未降低覆盖率门槛、未放大视觉阈值。
