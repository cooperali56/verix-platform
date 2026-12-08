# 个人设置能力映射（ORBIT-PERSONAL-01）

日期：2026-12-08
页面：`/app/account?section=profile|security|preferences|sessions|access`
入口：右上角账号菜单「个人设置」；不新增全局一级菜单。
范围：只接入当前账号的真实资料、密码、会话、登录记录、主题/权限；不进入系统设置或业务侧。

状态：READY / EXISTING / PARTIAL / BLOCKED / EXCLUDED / UNKNOWN。仅以当前仓库与 OpenAPI/后端源码为准。

## 1. 能力映射

| 能力 | API / 机制 | 权限 / 范围 | 数据来源 | 前端入口 | 状态 | 验收证据 |
|---|---|---|---|---|---|---|
| 当前账号身份 | `GET /identity/me`（Auth refresh） | 当前 Bearer 用户 | `id`、`username`、`is_admin`、`permissions` | 页面身份概览 | EXISTING | AuthProvider / E2E |
| 个人资料读取 | `GET /identity/profile` | 当前用户 | `username`、`display_name` | 个人资料 | EXISTING | 页面加载/错误状态 |
| 显示名称修改 | `PUT /identity/profile` | 当前用户；仅 `display_name` | 服务端响应 | 个人资料 → 保存修改 | READY | E2E 保存 + profile 刷新 |
| 用户名 / 用户编号 / 账号类型 | `/me` + profile | 当前用户 | 真实字段只读 | 个人资料只读字段 | READY | E2E/代码 |
| 邮箱 / 头像上传 / 简介 | 无字段/接口 | — | — | 不展示 | BLOCKED | 能力矩阵 |
| 修改密码 | `PUT /identity/profile/password` | 当前用户 + 当前密码；新密码 15–1024 字符 | 服务端 204 | 账户安全 | READY | E2E 成功/失败 |
| 密码显隐/校验 | `PasswordInput` + 真实最小长度 | 同上 | 前端非敏感状态 | 账户安全 | READY | E2E/单测 |
| 会话列表 | `GET /identity/profile/sessions` | 当前用户 | `id`、`created_at`、`expires_at`、`current` | 登录会话 | READY | 页面/E2E |
| 撤销单个会话 | `DELETE /identity/profile/sessions/{id}` | 当前用户；服务端拒绝当前会话 | 服务端响应 | 登录会话 | READY | E2E/接口 |
| 撤销其他会话 | `DELETE /identity/profile/sessions` | 当前用户 | 服务端响应 | 登录会话 | READY | E2E |
| 登录记录 | `GET /identity/profile/logins` | 当前用户 | `occurred_at`、`success` | 登录会话 | READY | 页面/E2E |
| 设备名称/IP/地理 | 响应无对应字段 | — | — | 不展示 | BLOCKED | 不伪造 |
| 主题偏好（深/浅/跟随系统） | `design-system/theme.tsx` + localStorage | 当前浏览器 | `verix-theme` 偏好；`prefers-color-scheme` 解析 | 界面偏好 | READY（本批扩展 system） | E2E 预览/持久化 |
| 减少动效 | 系统 `prefers-reduced-motion` + CSS | 当前浏览器/操作系统 | 媒体查询 | 不提供手动开关 | PARTIAL | 全局 CSS 生效 |
| 密度 / 时区 / 语言个人偏好 | 无个人级契约 | — | — | 不展示 | BLOCKED | 系统设置另有平台默认值，不能冒充个人偏好 |
| 我的角色 | `/me` 的 `is_admin` | 当前用户 | 超级管理员/成员 | 我的权限 | PARTIAL | 只读；后端未返回具体角色名/代码 |
| 有效权限 | `/me` 的 `permissions` | 当前用户 | 当前会话权限码 | 我的权限 | READY | 只读、按模块分组、真实分母 |
| 跨项目/隐藏资源权限 | 无接口 | — | — | 不展示 | EXCLUDED | 不扩散范围 |
| 多因素 / 恢复码 / API Token / 通知 | 无接口 | — | — | 不展示 | EXCLUDED | 不提供假入口 |
| 头像菜单入口/返回 | AppShell 用户菜单 + 路由 | 登录用户 | 当前路由 | `/app/account` | EXISTING | E2E 回归 |

## 2. 分类与真实字段

- **个人资料**：身份概览（显示名、用户名、用户编号、超级管理员/成员、当前账号）、显示名称编辑、用户名/编号/账号类型只读；没有邮箱/头像字段，不展示。
- **账户安全**：当前密码、新密码、确认密码；真实最小长度 15、最大 1024；不移植 Demo 的字母/数字/符号规则；密码只在内存，不写存储/URL/日志。
- **界面偏好**：深色、浅色、跟随系统；实时预览、重置回滚、保存后写入 `verix-theme`；系统主题监听 `prefers-color-scheme`。
- **登录会话**：真实会话 ID/创建/过期/当前标记；当前会话不可撤销；其他单个或全部撤销；设备名称因契约缺失不展示。
- **我的权限**：当前会话权限只读；按权限前缀分模块，计数与分母来自返回数组；不展示跨项目或隐藏资源。

## 3. 统计与安全口径

- 有效权限分母 = 当前 `/me` 返回的权限数组长度；模块计数之和等于分母；没有“全部平台权限”分母，不伪造 24/24。
- 主题是浏览器本地偏好，不走服务端；系统模式由 `matchMedia` 解析，OS 变化时同步。
- 所有写操作只访问当前用户接口，不传他人 ID；服务端 400/401/403 为最终结果。
- 会话撤销当前会话由服务端保护；前端不提供绕过入口。
- 表单脏状态由页面集中拦截；取消保留草稿，放弃后回滚主题预览并离开。

## 4. 已知阻塞 / 排除

1. 邮箱、头像、简介、通知、MFA、API Token 无接口，不展示。
2. 会话设备名、IP、地理位置无字段，不伪造。
3. 具体角色名称/代码除 `is_admin` 外无来源；只展示超级管理员/成员。
4. 密度、时区、语言个人偏好无个人级接口；系统设置中的平台默认值不能当作个人偏好。
5. 手动“减少动效”偏好无持久化机制；保留系统媒体查询与全局 CSS，不新增假开关。
6. 真实设备/多账号会话联调需要可用 dev 账号；E2E 使用真实形状 fixture。

## 5. 24 项验收对应

| 项 | 证据 |
|---|---|
| A01 | 本矩阵 |
| A02 | 账号菜单入口 E2E |
| A03 | 1440/1024/768/390 截图与文案审查 |
| A04 | 真实 Profile/Auth 字段；只读边界 |
| A05/A06 | profile PUT E2E、服务端校验 |
| A07/A08 | 15–1024 长度、确认、错误定位、password E2E |
| A09 | 深/浅/系统预览、保存、刷新 E2E |
| A10/A11 | 密度/时区 N/A；系统减少动效 CSS 审查 |
| A12 | 分类切换自定义放弃对话框 E2E |
| A13 | 防重复/保存失败/保留输入 |
| A14/A15 | 会话真实字段、当前保护、撤销 E2E |
| A16/A17 | 权限只读、分组、真实分母 |
| A18 | 加载/空/错误/无权限状态 |
| A19 | 四宽度无页面横向溢出 |
| A20 | axe 深浅、键盘/焦点/弹窗 |
| A21 | 复用组件/Token/主题系统 |
| A22 | 构建、请求、JS 异常、性能 |
| A23 | 登录/首页/用户与权限回归 |
| A24 | 截图、报告、偏差、资产登记 |
