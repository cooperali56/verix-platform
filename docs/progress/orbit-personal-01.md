# ORBIT-PERSONAL-01 · Personal Studio 个人设置验收

日期：2026-12-08
页面：Page 04 / 个人设置
范围：个人资料、账户安全、界面偏好、登录会话、只读权限；保留登录页、首页、用户与权限工作区；未进入系统设置或业务侧。

## 1. 结论

个人设置已按 Personal Studio 重构：单 h1、210px 局部导航、身份概览、分组面板、sticky 未保存操作栏、三模式主题预览、真实密码/会话/权限能力。24 项检查：**23 PASS、1 N/A**。N/A 为 A10「密度/时区等个人偏好」——当前没有个人级契约，未显示假选项。

真实账号/多设备联调尚未执行：dev `identity_users` 为空；E2E 使用真实接口形状 fixture。上线前需补真实管理员资料保存、真实密码变更、多设备会话撤销和权限对照。

## 2. 实际实现

| 文件 | 变更 |
|---|---|
| `apps/frontend/src/modules/account/account-settings-page.tsx` / `.module.css` | Personal Studio 重写：局部导航、身份卡、资料表单、密码规则/确认、主题预览、会话、权限分布、离开保护、Ctrl/⌘S、Ctrl/⌘K |
| `apps/frontend/src/design-system/theme.tsx` | ThemeProvider 增加 `ThemePreference`（dark/light/system）、`previewTheme`/`clearPreview`、系统媒体监听；保留兼容 API |
| `apps/frontend/index.html` | 首屏 inline 主题脚本支持 `system`，避免主题闪动 |
| `apps/frontend/src/design-system/components/command-palette.tsx` | 可选 `kicker`；个人设置搜索隐藏英文 kicker |
| `apps/frontend/src/modules/account/api.ts` | 使用 `getSharedProfile` 去重账号菜单与页面 profile 请求（不改接口） |
| `apps/frontend/e2e/settings.spec.ts` / `settings-visual.spec.ts` | 资料保存、密码确认、系统主题、未保存保护、CtrlK、视觉基线更新 |

无新增依赖、无后端改动、无 Mock 数据或虚假成功。

## 3. 真实能力边界

- Profile 仅 `username`/`display_name`；用户编号来自 `/me id`，账号类型来自 `is_admin`；没有邮箱/头像/简介字段。
- 密码规则严格为后端 15–1024 字符；不移植 Demo 的字母/数字/符号规则；密码只在内存。
- 会话真实字段为 `id/created_at/expires_at/current`；没有设备名/IP，不展示虚构值；当前会话不可撤销。
- 有效权限来自 `/me` 当前会话权限数组；按权限前缀分组，分母为返回数组长度；不伪造平台权限总数。
- 主题三种模式：深色/浅色/跟随系统；本地预览、保存写入 `verix-theme`、系统媒体变化同步。
- 密度/时区/语言个人偏好、MFA、通知、API Token 无契约，不展示或标注 N/A。

## 4. 测试证据

| 检查 | 命令 | 结果 |
|---|---|---|
| 类型 / ESLint / Prettier | `tsc --noEmit`、`eslint .`、`prettier --check .` | 通过 |
| 单元测试 | `vitest run` | 20 文件 / 97 项通过 |
| 个人/平台设置 E2E | `settings.spec.ts`（Chromium） | 10 项通过（含未保存保护、密码校验、系统主题、CtrlK） |
| 设置三浏览器 | `settings.spec.ts`（Firefox/WebKit） | 20 项通过（各 10 项） |
| 全量 Chromium | `playwright test --project=chromium` | 64 项通过，3 项真实账号跳过 |
| 视觉 | `--project=visual` | 43 项通过（个人设置基线更新） |
| 对比度 | `check-frontend-contrast.py` | 112 组通过 |
| 构建 | `vite build` | 通过 |

### 性能与响应式

| 视口 | LCP | CLS | 页面横向溢出 | 请求数 |
|---|---|---|---|---|
| 1440 个人资料 | 68ms | 0 | 0 | 2（refresh + profile） |
| 390 个人资料 | 56ms | 0 | 0 | 2 |
| 1440 登录会话 | 56ms | 0 | 0 | 4（refresh + profile + sessions + logins） |
| 390 登录会话 | 56ms | 0 | 0 | 4 |

1440/1024/768/390/320 五类个人视图测量无页面级横向溢出；局部导航 760px 以下横向滚动；表单两列转单列。

### 构建体积

| 指标 | 个人设置前 | 现在 | 变化 |
|---|---|---|---|
| JS | 519.16 kB / gzip 156.98 kB | 530.51 kB / gzip 159.62 kB | +2.2% / +1.7% |
| CSS | 135.57 kB / gzip 20.27 kB | 142.95 kB / gzip 21.79 kB | +4.9% / +6.7% |
| dist | 648K | 664K | +16K |

Vite 仍报告单 chunk >500kB 警告（既有基线问题）；功能构建成功，未做本批拆分。

## 5. 24 项验收

| ID | 结果 | 证据 / 说明 |
|---|---|---|
| A01 | PASS | [能力矩阵](personal-settings-capability-matrix.md) 覆盖接口、字段、权限、状态与不可用项 |
| A02 | PASS | 账号菜单进入 `/app/account`；侧栏无个人设置一级入口；E2E 验证 |
| A03 | PASS | 单 h1、无装饰英文/副标题/重复标题；1440/1024/768/390 截图 |
| A04 | PASS | 只展示 `/me` + profile 真实字段；无邮箱/头像假字段 |
| A05 | PASS | 显示名称保存 + profile reload + Toast；标题与侧栏同步事件 |
| A06 | PASS | 用户名/编号/账号类型只读；更新 API 只接受 `display_name`，服务端最终校验 |
| A07 | PASS | 15–1024 真实规则；字段错误、焦点定位、确认密码；E2E |
| A08 | PASS（fixture） | 密码 PUT 真实接口；成功后清空；密码不写存储/URL/日志；真实账号变更待补 |
| A09 | PASS | 深/浅/跟随系统；预览、重置、保存、刷新持久化；系统媒体监听 E2E |
| A10 | N/A | 密度/时区/语言无个人级契约；不展示假选项；系统设置平台默认值不能冒充 |
| A11 | PASS | `prefers-reduced-motion` 全局 CSS 生效；无手动开关（无个人持久化契约） |
| A12 | PASS | 分类/路由/刷新离开保护；取消保留、放弃回滚主题预览；E2E |
| A13 | PASS | 表单保存中禁用；失败保留输入并可重试；密码确认防重复 |
| A14 | PASS（fixture） | 真实 session id/created/expires/current；当前设备标记；无虚构设备名 |
| A15 | PASS（fixture） | 单个/全部撤销；当前会话保留；失败不删除列表；批量 E2E；真实多设备待补 |
| A16 | PASS | `/me` 权限只读；无授权/改角色入口；不请求他人数据 |
| A17 | PASS | 按前缀模块分组；分母 = 返回权限数组长度；E2E 展开核对 |
| A18 | PASS | Profile/会话/登录/密码/权限的加载、空、错误、无权限、失败状态 |
| A19 | PASS | 1440/1024/768/390/320 无页面横向溢出；长 ID 可换行 |
| A20 | PASS | `settings.spec` axe 深浅通过；键盘 CtrlS/CtrlK、焦点、确认弹窗 |
| A21 | PASS | 复用 Surface/FormField/PasswordInput/Button/ConfirmDialog/CommandPalette/StatusBadge/Empty/Error/Skeleton/Toast；仅扩展 ThemeProvider 与 CommandPalette kicker |
| A22 | PASS | LCP 56–68ms、CLS 0；JS 异常为空；profile 2 / sessions 4 请求；chunk 警告为既有 |
| A23 | PASS | 登录/首页/用户与权限/设置回归：全量 Chromium 64、视觉 43 |
| A24 | PASS | 截图、能力矩阵、24 项报告、偏差、公共资产登记齐全；生产无 Mock |

## 6. 截图

目录：`artifacts/orbit-personal/`

- 1440：`profile-1440-dark.png`、`profile-1440-light.png`、`security-1440-dark.png`、`preferences-1440-dark.png`、`sessions-1440-dark.png`、`access-1440-dark.png`
- 1024/768/390/320：`profile-*`、`security-*`、`preferences-*`、`sessions-*`、`access-*`
- 生产：`prod-1440-profile.png`、`prod-390-profile.png`、`prod-1440-sessions.png`、`prod-390-sessions.png`、`personal-prod-metrics.json`

## 7. 设计偏差与遗留

1. **A10 N/A**：密度/时区/语言个人偏好没有后端契约；未展示 Demo 的假选项。系统减少动效通过媒体查询生效，无手动偏好开关。
2. **A08/A14/A15 fixture**：真实密码变更、多设备会话、当前设备标识未在真实账号/多设备上联调；dev 用户表为空。上线前补。
3. **角色信息有限**：`/me` 仅提供 `is_admin`；只展示超级管理员/成员，不伪造具体角色名/代码。
4. **有效权限分母**：分母是当前会话返回权限数量，不是平台全部权限；避免 Demo 的 24/24 假总数。
5. **会话元数据**：设备名、IP、地理位置无接口；展示真实 ID/时间/current。
6. **主题预览**：保存/放弃统一由 ThemeProvider `previewTheme/clearPreview` 管理；页面不直接改 documentElement。
7. **Chunk 体积**：单 JS chunk >500kB 警告为既有基线；本批未拆分，作为后续性能项。
8. **真实账号**：人工验收需用真实管理员确认资料保存、密码变更、会话撤销和权限展示。

## 8. 公共资产登记

- `ThemeProvider` 扩展：`ThemePreference = dark|light|system`，`previewTheme`、`clearPreview`；兼容既有 `theme/setTheme/toggleTheme`。已更新组件登记。
- `CommandPalette` 扩展可选 `kicker`（空字符串隐藏装饰性英文）；个人设置 CtrlK 搜索复用。
- Personal Studio 页面模式：Identity Summary、Settings Nav、Dirty Action Bar、Theme Preview、Password Rules、Session Row、Permission Distribution；已登记在 [07_PERSONAL](../frontend-v2/07_PERSONAL.md) 与组件清单。
- 无新增第三方依赖。

## 9. 回滚

未提交。回滚恢复 `account-settings-page.*`、`theme.tsx`、`index.html`、`command-palette.tsx`、`account-settings-page` 测试与个人设置视觉基线；删除本报告/能力矩阵/07_PERSONAL 及 `artifacts/orbit-personal`。
