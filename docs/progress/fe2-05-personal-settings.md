# FE2-05S · 个人设置

- 状态：**已实施，待人工验收**
- 路由：`/app/account?section=profile|security|preferences|sessions|access`
- 入口：右上角账号菜单 → 个人设置；不增加全局侧栏入口
- 依据：[Settings Capability Matrix](settings-capability-matrix.md)

## 已接入能力

| 分类 | 真实接口/机制 | 功能 | 状态 |
|---|---|---|---|
| 个人资料 | `GET/PUT /identity/profile` | 显示名称读写；登录名只读；资料保存同步账号菜单 | PASS |
| 账户安全 | `PUT /identity/profile/password` | 当前密码、新密码、确认密码；服务端校验与失效策略 | PASS |
| 界面偏好 | `verix-theme` localStorage + ThemeProvider | 深/浅主题即时生效、刷新保留 | PASS |
| 登录会话 | `GET /identity/profile/sessions`、`DELETE /sessions`、`DELETE /sessions/{id}` | 当前/其他会话，撤销其他或单个会话 | PASS |
| 登录记录 | `GET /identity/profile/logins` | 当前账号最近登录结果 | PASS |
| 我的权限 | `GET /identity/me`（AuthProvider） | 只读有效权限和管理员标记 | PASS |

## 明确未展示

- 邮箱、头像上传、个人简介：后端无字段/接口，BLOCKED。
- 通知偏好、个人 API Token：后端无接口，BLOCKED。
- 个人语言、时区、密度：只有系统默认配置，没有个人级接口，BLOCKED。

## 交互与安全

- 资料保存后派发 `verix:profile-updated`，账号菜单重新读取真实 profile。
- 密码不写入 localStorage、URL、日志或 Toast；错误保留输入。
- 当前会话不允许撤销；服务端仍做最终约束。
- 资料只提交 `display_name`，不提交角色、状态或他人 ID。
- 个人设置和系统设置分离；个人设置不作为管理员视角。

## 验证

- 设置页 E2E：资料保存、密码修改、会话撤销、主题、有效权限、无重复一级菜单。
- 真实集成 `users-real`：管理员资料保存成功；真实后端返回 `profile`/`sessions`。
- `accounts-probe.py` 验证资料、会话撤销、密码修改、跨用户拒绝和恢复流程。
- axe：个人设置深/浅主题 0 violations。
- 截图：
  - [个人资料深色](assets/fe2-05-06/settings-personal-1440-dark.png)
  - [个人资料浅色](assets/fe2-05-06/settings-personal-1440-light.png)
  - [账户安全](assets/fe2-05-06/settings-security-dark.png)
  - [界面偏好](assets/fe2-05-06/settings-preferences-dark.png)
  - [登录会话](assets/fe2-05-06/settings-sessions-dark.png)
  - [我的权限](assets/fe2-05-06/settings-access-dark.png)

**Phase 05 结论：PASS（已支持能力全部接入；BLOCKED 项未创建入口）。**
