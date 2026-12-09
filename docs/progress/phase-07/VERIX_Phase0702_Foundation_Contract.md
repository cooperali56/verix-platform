# VERIX Phase 07.0.2 — Foundation Contract

日期：2026-12-08
范围：平台配置真实消费、主题/语言/密度/平台名、配置权限契约、保存生效与测试。
状态：**实现与自动化验证完成；工作树未提交；人工视觉验收待确认；Linux 视觉仍 BLOCKED。**

## 1. 完成事项

| Task | 结果 | 说明 |
|---|---|---|
| A 配置契约分析 | PASS | 见 [配置契约矩阵](VERIX_Configuration_Contract_Matrix.md) |
| B 统一配置消费层 | PASS | `PlatformConfigProvider`，基于 React Context/Fetch，无新状态库 |
| C 默认主题 | PASS | 平台主题、用户显式覆盖、`platform` 继承、系统监听、缓存首屏 |
| D 默认语言 | PARTIAL | 仅 zh-CN 资源；en-US 禁用/回退，不伪造英文 |
| E 默认密度 | PASS | `data-density` + 现有 control/table/nav/gutter Token；无个人密度模型 |
| F 平台名称 | PASS | 登录副文案、文档标题、系统信息；Logo/路由/ORBIT 名称不变 |
| G 配置权限 | PASS | 前端 `config:update && is_admin`；服务端 super_admin 最终裁决 |
| H 保存生效 | PASS | 当前客户端 reload；版本/409/失败处理沿用；无跨客户端实时推送 |
| I 测试回归 | PASS | 单元 102、Chromium 70/3 skip、跨浏览器 32、视觉 43、后端 33 |

## 2. 实际修改文件

- `apps/frontend/src/shared/config/platform-config.tsx`（新增）：公开 defaults 读取、合法性归一、缓存、密度/语言解析。
- `apps/frontend/src/app/app.tsx`：Provider 顺序 `PlatformConfigProvider → ThemeProvider`。
- `apps/frontend/src/design-system/theme.tsx`：`platform` 偏好、平台主题解析、系统监听、跨标签继承。
- `apps/frontend/src/design-system/styles/tokens.css`：compact/comfortable 密度 Token；`--vx-table-head`。
- `apps/frontend/src/design-system/components/data-table.module.css`：表头/行使用密度 Token（默认 42/56 不变）。
- `apps/frontend/src/modules/account/account-settings-page.tsx/.module.css`：新增“跟随平台”主题选项与预览。
- `apps/frontend/src/modules/platform/config-section.tsx`：super_admin 编辑门禁、英语选项提示/禁用、保存后刷新配置。
- `apps/frontend/src/pages/login-page/login-page.tsx`：登录副文案使用平台名称。
- `apps/frontend/src/shared/lib/use-document-title.ts`：文档标题末尾品牌名替换为平台名称。
- `apps/frontend/index.html`：首屏读取公开配置缓存的主题偏好，减少闪烁；不注入敏感配置。
- `apps/frontend/tests/platform-config.test.tsx`（新增）：优先级、非法回退、失败、密度、标题。
- `apps/frontend/e2e/settings.spec.ts`：普通管理员 config:update 只读回归。
- `apps/frontend/tests/setup.ts`：清理测试密度属性。
- 视觉基线：`settings-system-1440-dark.png`、`settings-system-1440-light.png`、`settings-preferences-dark.png`（必要功能变化；PENDING_REVIEW）。

未新增依赖；未修改后端接口、认证授权规则、已验收页面布局。

## 3. 配置优先级与解析

1. 用户 localStorage `verix-theme=dark|light|system`。
2. 用户 `platform` 或未设置 → 平台 `default_theme`。
3. 内置 `dark`。
4. `system` 由 `prefers-color-scheme` 解析。

- `platform` 是浏览器级“继承”标记，不写入服务端，不伪造个人字段。
- 平台默认值不写入用户 `verix-theme`。
- 公共配置缓存 `verix-platform-defaults:v1` 只含公开 defaults，不含用户偏好/令牌。
- 登出/账号切换：公共配置可复用；主题是浏览器偏好，不是用户级缓存。

## 4. 密度与语言

- 密度：`auto → standard`；`compact/standard/comfortable` 改变 control/table/nav/page gutter；默认视觉（auto/standard）保持。
- 语言：前端仅提供 zh-CN 资源；配置页 English 选项禁用并提示“界面未接入”；`en-US` 返回时安全回退 zh-CN；日期/数字继续使用 zh-CN `Intl`。**PARTIAL，无 i18n 框架。**
- 平台名称：trim、去控制字符、截断 48、空回退 VERIX；React 文本渲染，无 HTML 注入。登录页 Logo 仍为 VERIX。

## 5. 权限与保存

- 前端 `canUpdate = hasPermission(config:update) && user.is_admin`；`is_admin` 来自后端 `actor.access.super_admin`。
- 服务端 PUT 仍要求 `config:update` + super_admin；未移除/放宽。
- 普通管理员有 config:update：配置只读提示、无保存按钮、字段 disabled。
- 保存成功：后端 version+1/缓存失效/审计；当前客户端 `platformConfig.reload()` 获取新公开 defaults；用户显式主题仍优先。
- 409：保留草稿并提示刷新；422/网络异常保留错误；无跨客户端实时同步。
- 保存提示“系统配置已保存”与后端真实成功一致。

## 6. 测试结果

| 检查 | 结果 |
|---|---|
| tsc / ESLint / Prettier | 通过 |
| Components | 39/5 |
| Contrast / Legacy colors | 112 组通过 / 通过 |
| 单元 | **102 passed**（before 97） |
| Chromium 全量 | **70 passed / 3 skipped**（before 69） |
| 设置 Firefox+WebKit | **32 passed**（before 30） |
| 视觉 | **43 passed**（3 张必要基线更新） |
| 构建 | JS 546.40 kB / gzip 163.05 kB；CSS 156.90 kB / gzip 23.74 kB |
| 前端覆盖 | statements **42.84%**、branches **37.86%**、functions **41.22%**、lines **44.69%**（before 41.97/37.51/40.29/43.72） |
| 后端 | Ruff/Pyright 通过；**33 passed**；覆盖率 **57%**（无后端修改） |

3 个跳过仍为真实登录、真实首页项目、真实用户创建/激活；缺 `VERIX_E2E_URL` + 种子凭据。

## 7. 视觉差异

必要变化（PENDING_REVIEW）：

- 系统参数：`default_locale` English 选项禁用并增加提示；密度 auto 标签明确为“自动（标准）”。
- 个人设置 → 偏好：新增“跟随平台”主题选项。
- 其他页面无视觉改动；默认 density=auto→standard，保持原视觉。
- 3 张 darwin 基线更新，未自动更新其他 40 张；差异图见 `artifacts/phase0702-visual-diff/contact-sheet.png`；43 张视觉通过不等于人工验收。

## 8. 未解决/阻塞

1. 无个人 locale/density 服务端字段；只能继承平台默认。
2. 前端无英文资源，en-US 为 PARTIAL/回退；未引入 i18n。
3. 首次访问（无缓存）可能短暂使用内置 dark；缓存后 inline script 减少闪烁。
4. 无跨客户端实时同步；其他客户端需刷新/重新读取。
5. 浏览器级主题不按账号隔离；这是现有模型，不把平台值写入用户偏好。
6. Linux 视觉仍 BLOCKED（Ubuntu 24.04 x86_64 环境未执行）。
7. 工作树未提交；未 push。

## 9. 结论

Phase 07.0.2 的配置真实消费与权限语义已闭环到现有契约可支持的最大范围；不能支持的英文/个人自然语言/密度偏好和无 SSR 首屏已明确为 PARTIAL/残余，不伪造。下一步可进入 07.1 公共交互治理；Linux 视觉门禁仍为 P0。
