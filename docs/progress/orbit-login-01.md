# ORBIT-LOGIN-01 · Login Experience 3.0 实施与验收

日期：2026-12-08
分支：`feat/frontend-v2`
范围：仅登录页及其必要公共基础能力；不修改后端、认证协议、权限契约、其他业务页面。

## 1. 结论

登录页已按 `VERIX_ORBIT_Login_Demo.html` 与 `VERIX_ORBIT_Login_Codex_Prompt.md` 重建为编辑式双区 ORBIT 认证体验，认证逻辑继续复用现有真实 `/api/v1/identity/login`、会话恢复、内部重定向与错误映射。

除“正确凭证的真实成功链路”（L08）外，其余可实现检查已执行并通过。L08 状态：本机 dev 栈 `identity_users` 为空，维护者本次选择跳过真实成功链路补验。按验收规则，本期**不得宣称验收通过**，进入人工视觉/交互验收；L08 保留 NOT RUN，待后续补验。

## 2. 实现与变更

| 文件 | 变更 |
|---|---|
| `apps/frontend/src/pages/login-page/login-page.tsx` | 重建页面：ORBIT 双区、阶段交互、主题/减少动效、帮助、Caps Lock、错误聚焦、真实认证与错误映射 |
| `apps/frontend/src/pages/login-page/login-page.module.css` | 新增页面布局、响应式、状态与动效样式 |
| `apps/frontend/src/pages/login-page/orbit-visual.tsx` / `.module.css` | 原创 SVG 验证轨道、四阶段节点、非实时数据声明 |
| `apps/frontend/src/pages/login-page/help-dialog.tsx` / `.module.css` | 可访问帮助弹层：Escape、焦点限制、焦点归还 |
| `apps/frontend/src/design-system/components/brand-mark.tsx` / `.module.css` | 抽取 VERIX 标识为公共组件（沿用现有 V 字标记，未引入原型替代 Logo） |
| `apps/frontend/src/design-system/components/form-field.tsx` | 新增 `extra` 附加说明槽，关联 `aria-describedby`，用于 Caps Lock 提示 |
| `apps/frontend/src/design-system/styles/tokens.css` | 新增认证语义色、认证排版与动效 Token；未修改既有全局色值 |
| `apps/frontend/src/layouts/auth-layout/auth-layout.tsx` | 改用 `BrandMark`，`/recover` 布局与行为不变 |
| `apps/frontend/src/design-system/index.ts` | 导出 `BrandMark` |
| `docs/design/frontend-v2-components.json`、`docs/design/FRONTEND-V2-COMPONENTS.md` | 登记 `core.brand-mark`，更新 FormField 状态 |
| `docs/standards/04-FRONTEND-STANDARD.md` | 记录登录页 ORBIT Shell 与 `/recover` 分工、动效/帮助/安全约束 |
| `docs/design/FRONTEND-V2-COLOR-SYSTEM.md` | 记录认证语义层与受控渐变例外、98 组对比度检查 |
| `apps/frontend/tests/login-page.test.tsx`、`tests/brand-mark.test.tsx` | 更新并补充单元测试 |
| `apps/frontend/e2e/login.spec.ts`、`login-states.spec.ts`、`login-visual.spec.ts` 等 | 更新选择器，补充帮助/动效/阶段/Caps Lock/320px/重复提交测试；更新 4 张登录视觉基线 |

未新增依赖，未修改后端、OpenAPI、Cookie/CSRF、会话存储或权限码。

## 3. 能力事实

- 登录方式：仅账号 + 密码；无 MFA、SSO、记住登录、第三方登录。
- 密码恢复：由管理员发放一次性设置凭据，在 `/recover` 完成；登录页不放直达入口，帮助弹层只说明该真实流程。
- 会话：访问令牌仅在内存；刷新依赖同源 Cookie 与 `X-Verix-CSRF`；退出与过期沿用现有会话层。
- 不包含：Demo 场景选择器、示例账号、模拟成功页、模拟延迟、填充按钮、DEMO 标记或“非生产环境”文案。

## 4. 质量证据

| 检查 | 命令 | 结果 |
|---|---|---|
| 类型检查 | `node_modules/.bin/tsc --noEmit` | 通过 |
| Lint | `node_modules/.bin/eslint .` | 通过 |
| 格式 | `node_modules/.bin/prettier --check .` | 通过 |
| 组件/Token 门禁 | `python3 scripts/check-frontend-v2-components.py` | 通过（38 组件 / 4 布局） |
| 旧色扫描 | `python3 scripts/check-frontend-legacy-colors.py` | 通过 |
| 对比度 | `python3 scripts/check-frontend-contrast.py` | 通过（98 组，含 12 组认证层） |
| 单元测试 | `node_modules/.bin/vitest run` | 18 文件 / 87 项通过 |
| 登录 E2E | `playwright test e2e/login.spec.ts --project=chromium --project=firefox --project=webkit` | 48 项通过（16×3） |
| 全量 E2E（Chromium） | `playwright test --project=chromium` | 53 项通过，3 项真实账号用例跳过 |
| 视觉回归 | `playwright test e2e/login-visual.spec.ts --project=visual` | 4 项通过，连续两次复跑稳定 |
| 生产构建 | `tsc --noEmit && vite build` | 通过 |

### 构建体积（生产）

| 指标 | 改造前 | 改造后 | 变化 |
|---|---|---|---|
| JS | 468.11 kB / gzip 141.49 kB | 480.64 kB / gzip 145.45 kB | +2.7% / +2.8% |
| CSS | 100.07 kB / gzip 14.20 kB | 114.94 kB / gzip 17.12 kB | +14.9% / +20.6% |
| 产物目录 | 564K | 592K | +28K |

### 渲染性能（本地生产构建，Chromium）

| 视口 | LCP 前 → 后 | CLS 前 → 后 |
|---|---|---|
| 1440×900 dark | 32ms → 48ms | 0 → 0 |
| 1440×900 light | 40ms → 48ms | 0 → 0 |
| 390×844 dark | 32ms → 36ms | 0 → 0 |

INP 未测量（NOT RUN）：当前仓库没有 web-vitals/Lighthouse 依赖，未用估算值代替。LCP 为本地静态服务单次采样，不作为生产 SLA。

## 5. 21 项验收

| ID | 结果 | 证据 / 说明 |
|---|---|---|
| L01 | PASS | 1440×900：`scrollWidth=clientWidth=1440`，表单与主按钮完整可见；截图 `final-1440-dark.png`、`final-1440-light.png` |
| L02 | PASS | 1920/1024/768/390/320 无横向溢出；1024×768 需 54px 纵向滚动但表单完整；768/390/320 表单优先、可纵向滚动；截图 `final-1920/1024/768/390/320-*.png` |
| L03 | PASS | 深浅主题截图；主题切换持久化 E2E；axe 双主题无违规；认证层 12 组对比度通过 |
| L04 | PASS（待人工视觉） | 使用既有排版 Token + 认证展示字号；中英文层级/间距由截图供人工审阅 |
| L05 | PASS | E2E：Tab 从账号到密码、显示密码按钮、Enter 提交；阶段按钮与帮助按钮原生可聚焦 |
| L06 | PASS | 单元 + E2E：空账号/空密码不发请求，显示必填错误并聚焦首个错误字段 |
| L07 | PASS | E2E：密码显隐、Caps Lock 提示、粘贴未被阻止；保留 `autocomplete` 供密码管理器 |
| L08 | NOT RUN | dev `identity_users` 为空；维护者本次选择跳过真实成功链路，未以 Mock 代替 |
| L09 | PASS | E2E：401 显示“账号或密码不正确。”，无账户存在性泄露；请求编号保留 |
| L10 | PASS | E2E 网络中断/500；补充脚本验证 15s 超时与 429，失败后输入保留、表单恢复 |
| L11 | PASS | 单元并发提交只调用一次；E2E 加载中按 Enter 仍只有 1 次请求 |
| L12 | N/A | 后端未提供 MFA/SSO/记住登录；未新增入口 |
| L13 | PASS（真实登录部分待 L08） | E2E 已有会话跳转 `/app`、匿名访问 `/app` 回 `/login`、过期提示、外部 `next` 回退；真实刷新/退出随 L08 补验 |
| L14 | PASS | 代码扫描无密码日志/埋点/localStorage/sessionStorage；令牌仅内存；构建产物无 demo 标记 |
| L15 | PASS | E2E：帮助弹层 Escape 关闭、Tab 焦点限制、关闭后焦点回到触发按钮；内容仅陈述管理员发放凭据 |
| L16 | PASS | E2E：四阶段按钮 `aria-pressed` 切换、描述更新；SVG 明确“非实时运行数据”；无假指标 |
| L17 | PASS | 手动“动效关”暂停轨道/脉冲/虚线并保留认证；`prefers-reduced-motion` 下计算动画时长 1e-05s |
| L18 | PASS | 98 组 Token 对比度通过；认证层 14.77/9.77/13.51/12.83/8.46/6.73（dark）与 14.77/9.77/13.51/14.07/7.03/6.56（light）；axe 双主题通过 |
| L19 | PASS（INP NOT RUN） | 见构建体积与 LCP/CLS 表；INP 未测量并如实标注 |
| L20 | PASS | 生产产物无 `demo-only`/示例账号/模拟认证/成功页/`/design` 路由；无“原型”“演示”文案 |
| L21 | PASS（Chromium 全量） | 全量 Chromium 53 项通过，含首页、用户、角色、权限、个人/系统设置、恢复页；Firefox/WebKit 本批仅复跑登录 48 项 |

## 6. 截图

目录：`artifacts/orbit-login/`

- 视口：`final-1440-dark.png`、`final-1440-light.png`、`final-1920-dark.png`、`final-1024-dark.png`、`final-768-dark.png`、`final-390-dark.png`、`final-390-light.png`、`final-320-dark.png`
- 状态：`final-phase-design-dark.png`、`final-validation-dark.png`、`final-error-dark.png`、`final-loading-dark.png`、`final-capslock-dark.png`、`final-help-dark.png`、`final-rate-limit-dark.png`、`final-timeout-dark.png`
- 改造前对照：`before-desktop-dark.png`、`before-desktop-light.png`、`before-mobile-dark.png`
- 生产前后指标：`prod-before-metrics.json`、`prod-after-metrics.json`

## 7. 已知问题与限制

1. **L08 未验证**：dev 无账号，维护者本次选择跳过；真实成功链路未验证，补验后可关闭。
2. **品牌资产**：仓库仍无正式 Logo SVG；继续使用既有 V 字标记，未采用 Demo 中的替代图形。
3. **视觉验收**：布局/状态/对比度已自动检查，最终视觉判断需人工查看截图。
4. **滚动**：1024×768 因顶部/底部元信息多出 54px 纵向滚动；768/390/320 为表单优先的长页面，属设计预期。
5. **登录页不再使用 `AuthLayout`**：`/recover` 继续使用原 42/58 Editorial 布局；两者只共享认证契约。
6. **INP**：未建立实验室 INP 采集，保留 NOT RUN。
7. **Firefox/WebKit 全量回归**：本批未重跑非登录页面，仅 Chromium 全量；共享 Token/FormField 变更为增量，已在 Chromium 与单元测试覆盖。

## 8. 回滚

本批未提交；回滚方式为恢复以下文件到 HEAD：

```sh
git restore apps/frontend/src/pages/login-page \
  apps/frontend/src/design-system/components/brand-mark.tsx \
  apps/frontend/src/design-system/components/brand-mark.module.css \
  apps/frontend/src/design-system/components/form-field.tsx \
  apps/frontend/src/design-system/components/form-field.module.css \
  apps/frontend/src/design-system/styles/tokens.css \
  apps/frontend/src/design-system/index.ts \
  apps/frontend/src/layouts/auth-layout/auth-layout.tsx \
  apps/frontend/src/layouts/auth-layout/auth-layout.module.css \
  apps/frontend/tests/login-page.test.tsx apps/frontend/tests/brand-mark.test.tsx \
  apps/frontend/e2e/login.spec.ts apps/frontend/e2e/login-states.spec.ts \
  apps/frontend/e2e/login-visual.spec.ts apps/frontend/e2e/login-real.spec.ts \
  apps/frontend/e2e/home.spec.ts apps/frontend/e2e/home-real.spec.ts \
  apps/frontend/e2e/users-real.spec.ts \
  apps/frontend/e2e/visual-baselines/darwin/login-*.png \
  docs/design/frontend-v2-components.json docs/design/FRONTEND-V2-COMPONENTS.md \
  docs/design/FRONTEND-V2-COLOR-SYSTEM.md docs/standards/04-FRONTEND-STANDARD.md
```

新增文件需一并删除：`pages/login-page/orbit-visual.*`、`help-dialog.*`、`design-system/components/brand-mark.*`、`tests/brand-mark.test.tsx`。