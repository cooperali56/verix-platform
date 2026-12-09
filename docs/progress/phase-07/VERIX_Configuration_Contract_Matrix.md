# VERIX Phase 07.0.2 — 配置契约矩阵

日期：2026-12-08
范围：`default_theme`、`default_locale`、`default_density`、`platform_name`、`login_attempts`、个人主题偏好与配置权限。
依据：后端 `system`/`identity` 源码、OpenAPI、前端运行时源码；不依据 HTML 原型。

## 1. 平台级配置

| 配置 | 后端类型/合法值 | 服务端默认 | 读取/更新 | 认证/权限 | 前端读取 | 缓存 | 实际消费 | 保存后生效 |
|---|---|---|---|---|---|---|---|---|
| `default_theme` | `Theme = "light"\|"dark"\|"system"` | `system` | `GET /system/configuration`；`PUT /system/configuration`；`GET /system/defaults`（公开子集） | GET config: `config:read`；PUT `config:update` **且 `super_admin`**；defaults 公开 | `PlatformConfigProvider` → `ThemeProvider.platformTheme` | 后端 Redis `system:configuration:public:v1:{version}` TTL 300；前端 localStorage 公共默认缓存 | 平台默认主题；用户显式 localStorage 主题优先级更高；`platform` 选项恢复继承 | 保存后后端版本+1/缓存失效；当前客户端 `reload()` 后生效；其他客户端下次读取/刷新；不做实时推送 |
| `default_locale` | `Locale = "zh-CN"\|"en-US"` | `zh-CN` | 同上 | 同上 | `PlatformConfigProvider` 校验；`locale` 仅 **zh-CN**，`requestedLocale` 保留原始值 | 同上 | 当前界面仅简体中文；`en-US` 回退 zh-CN，配置页 English 选项禁用并提示“界面未接入” | 当前客户端重新读取后 `lang=zh-CN`；无 i18n 资源，英文不生效（PARTIAL） |
| `default_density` | `Density = "auto"\|"compact"\|"standard"\|"comfortable"` | `auto` | 同上 | 同上 | `PlatformConfigProvider`；`auto → standard` | 同上 | `data-density` 设置于 `<html>`；`tokens.css` 覆盖 control/table/nav/page gutter；DataTable 使用 `--vx-table-row/head` | 重新读取后当前客户端密度立即变化；无个人密度偏好 |
| `platform_name` | `str`，1–48，后端禁止控制/格式字符 | `VERIX` | 同上；`/system/defaults` 公开 `platform_name` | 同上；defaults 不需要登录 | `PlatformConfigProvider`：trim、去控制字符、48 截断、空回退 VERIX | 同上 + localStorage 公共默认缓存 | 登录副文案、所有 `useDocumentTitle` 的末尾品牌名、系统信息、配置页 | 当前客户端 reload 后标题/文案更新；Logo 仍为 VERIX |
| `login_attempts` | `int` 1–5 | 5 | `GET/PUT /system/configuration` | 同上 | 平台安全配置表单 | 后端配置 | 后端登录限流 | 保存后后端策略变更；当前客户端不改 |

## 2. 服务端真实契约

- 数据模型：`system_configuration` 单行 `id=1`，`version` 单调递增，`overrides` JSONB；`system_configuration_changes` 记录版本、actor、request_id、before/after。
- 白名单：`registry.py` 仅 5 个键；PUT `ConfigUpdate.changes` 只接受白名单；版本不匹配返回 409；安全组变更缺少 `confirm_security` 返回 422。
- 写权限：`main.py` 的 `update_configuration` 先 `Rbac.mutation(config:update)`，再强制 `actor.access.super_admin`；普通 `config:update` 角色不能写。
- 读取：`GET /system/configuration` 需 `config:read`；`GET /system/defaults` 公开，仅返回 `version/platform_name/default_theme/default_locale/default_density`，不含安全配置。
- 审计：配置写入由后端 `system.config.update` 记录 before/after；保存失败不伪造成功。
- 缓存：`PublicDefaults` Redis key 按 version，TTL 300s；写入后删除旧 version key；客户端不假设跨客户端实时同步。

## 3. 个人偏好真实模型

| 偏好 | 存储 | 合法值 | 是否有服务端个人字段 | 说明 |
|---|---|---|---|---|
| 主题 | `localStorage["verix-theme"]` | `light`/`dark`/`system`/`platform` | 否 | 浏览器级偏好；`platform` 表示继承平台默认，不写服务端；账号切换不会自动换主题 |
| 语言 | 无个人字段 | — | 否 | 只能继承平台默认；当前仅 zh-CN UI |
| 密度 | 无个人字段 | — | 否 | 只能继承平台默认；无个人覆盖 |
| 平台名称 | 无个人字段 | — | 否 | 平台级品牌信息 |

> **契约缺口**：后端没有用户个人 theme/locale/density 字段。本项目**不把平台默认值伪装成个人偏好**；`platform` 是浏览器级“继承”标记。未设置（无 localStorage）与显式 `platform` 均解析到平台默认；显式 `dark/light/system` 覆盖平台。因无个人字段，无法做到服务端跨设备同步。

## 4. 优先级

1. 用户显式 localStorage 主题（`dark/light/system`）
2. 用户显式 `platform`（继承）或未设置 → 平台 `default_theme`
3. 应用内置 `dark`
4. 系统主题：平台/用户选择 `system` 时由 `prefers-color-scheme` 解析

- `default_theme=system` 不覆盖用户显式 dark/light。
- 用户恢复到 `platform` 后，平台配置改变会重新生效。
- 平台默认值不会写入 `verix-theme`；只有用户操作写入。
- 公共配置缓存（`verix-platform-defaults:v1`）是全局公开值，不按用户隔离；不包含用户偏好或令牌。

## 5. 加载/失败/缓存

| 场景 | 行为 |
|---|---|
| 首次加载、无缓存 | 内置 dark/VERIX/zh-CN/standard 先渲染；请求成功后应用平台默认；首屏可能短暂使用内置 dark（无 SSR/预注入，残余风险） |
| 有公共配置缓存 | 首屏 inline script 读缓存的 `default_theme`；Provider 首次渲染使用缓存；后台重新校验 |
| 请求失败 | 保留缓存/内置安全回退；`status=error`，不阻塞页面，不使用假值 |
| 非法值 | 逐字段规范化；未知 theme/density/locale 回退；平台名空/超长/控制字符回退/截断 |
| 保存成功 | 后端版本/缓存失效；当前客户端 `reload` 获取新 defaults；显式个人主题仍优先 |
| 保存 409 | 保留草稿并提示刷新；不自动覆盖 |
| 登出/切换账号 | 公共平台配置可复用；个人主题是浏览器级，不会错误写入平台配置；无用户偏好缓存串用 |

## 6. 权限矩阵

| 操作 | 前端判断 | 服务端最终规则 | 结果 |
|---|---|---|---|
| 查看配置页/字段 | `config:read` 路由守卫 | `config:read` | READY |
| 编辑字段/保存按钮 | `config:update` **且 `user.is_admin`** | `config:update` + `super_admin` | 一致 |
| 普通管理员有 config:update | 只读提示，无保存按钮 | 403 | 不再出现“可编辑但保存 403” |
| 直接 API PUT | — | 403/401 | 服务端拒绝 |
| 保存安全配置 | `confirm_security` 二次确认 | 422 if missing | READY |
| 配置读取失败 | 保留回退/错误状态 | — | READY |

## 7. 平台名称展示与安全

- 登录页：副文案使用 `platform_name`；Logo/产品标识 VERIX 不变。
- 浏览器标题：`useDocumentTitle` 将末尾 `VERIX` 替换为规范化平台名；无 HTML 注入，React 文本渲染。
- 系统信息：真实公开默认值展示。
- 应用壳：路由标题统一使用上述 hook；Logo/路由/ORBIT 名称不变。
- 空值 → VERIX；>48 → 截断；控制字符剔除；接口异常 → 缓存/内置回退；不公开完整 `system/configuration`。
- 登录前公开读取：`/system/defaults` 是已有公开契约，不含安全/敏感字段。

## 8. 实际生效行为

| 配置 | 当前客户端 | 其他客户端/新会话 | 备注 |
|---|---|---|---|
| theme | 当前客户端 reload 后立即（布局 effect） | 再次加载/读取后；无推送 | 用户显式主题继续覆盖 |
| locale | 重新读取后 `lang/zh`；无英文资源 | 同 | PARTIAL |
| density | 重新读取后 `data-density` 与 CSS 变量即时 | 同 | 无个人覆盖 |
| platform_name | reload 后标题/登录文案 | 同 | Logo 不变 |
| login_attempts | 后端登录策略即时 | 登录请求生效 | 前端只显示配置 |

## 9. 残余问题

1. 首屏无 SSR/服务端注入，首次访问可能短暂使用内置 dark；缓存后明显减少。
2. 后端允许 `en-US`，前端仅 zh-CN；已禁用选择并回退，属于 PARTIAL，不伪造英文。
3. 无个人 locale/density 服务端字段，无法实现跨设备个人偏好；不把平台值写为个人值。
4. 无跨客户端实时同步；保存后其他客户端需刷新/重新读取。
5. 浏览器级主题在账号切换时保持；这是现有模型，不是用户级缓存；若要求账号级主题，需新增个人偏好契约（不在本批）。
6. 配置读取后端 Redis 300s 仅影响 `defaults`，版本写入会删除旧键；客户端仍以实际响应为准。
