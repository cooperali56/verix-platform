# ORBIT 04 — Personal Studio 个人设置

日期：2026-12-08
路由：`/app/account?section=profile|security|preferences|sessions|access`
入口：右上角账号菜单「个人设置」；不新增全局一级菜单。

## 页面简报

| 项 | 内容 |
|---|---|
| 模式 | Personal Studio / Settings Workspace |
| 用户任务 | 修改显示名称、修改密码、预览/保存主题、查看并撤销会话、只读查看角色与有效权限 |
| 布局 | 210px 局部导航 + 内容面板；宽屏两列表单，窄屏横向分类与单列 |
| 主题 | 深色 / 浅色 / 跟随系统；本地预览、保存持久化、放弃回滚 |
| 数据 | 当前用户 profile、`/me` 会话权限、会话、登录记录；全部真实接口 |
| 非目标 | 邮箱/头像/通知/MFA/API Token、密度/时区个人偏好、系统设置与业务侧 |

## 真实边界

- Profile 仅 `username`、`display_name`；用户编号来自 `/me` `id`，账号类型来自 `is_admin`；没有邮箱/头像字段。
- 密码后端规则为 15–1024 字符；不移植 Demo 的字母/数字/符号规则。
- 会话仅有 `id`、`created_at`、`expires_at`、`current`；不展示虚构设备名/IP。
- 有效权限来自 `/me` 当前会话权限数组，按前缀分组只读展示；分母为返回数组长度。
- 密度/时区无个人级契约；不展示假选项。手动减少动效无持久化机制，保留系统媒体查询。

## 交互

- 分类切换、路由离开、刷新通过统一 `useBlocker` 自定义对话框保护；取消保留草稿，放弃回滚主题预览。
- Profile/Security/Preferences 支持 Ctrl/⌘S 保存；保存中禁用重复提交。
- 密码错误字段定位；密码只在内存，不写 URL/localStorage/日志。
- 主题预览由 `ThemeProvider.previewTheme` 管理，不直接改 `documentElement`；保存/丢弃统一。
- Ctrl/⌘K 打开个人设置分类搜索；复用 CommandPalette，隐藏装饰性英文 kicker。
- 会话当前设备受保护；撤销其他/单个失败不删除列表。

## 页面资产

- 页面级模式：Identity Summary、Settings Nav、Dirty Action Bar、Theme Preview、Password Rules、Session Row、Permission Distribution。
- 公共基础：ThemeProvider 扩展 `ThemePreference`（dark/light/system）与 `previewTheme/clearPreview`；CommandPalette 增加可选 `kicker`。
- 复用：Surface、FormField、PasswordInput、Button、ConfirmDialog、CommandPalette、StatusBadge、Alert、EmptyState、ErrorState、Skeleton、Toast。
- 验收：见 [ORBIT-PERSONAL-01](../progress/orbit-personal-01.md)。
