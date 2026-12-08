# ORBIT 03 — 用户与权限统一工作区

日期：2026-12-08
页面：`/app/settings/users`、`/roles`、`/permissions`（同一 `AccessWorkspacePage` 壳层）

## 页面简报

| 项 | 内容 |
|---|---|
| 类型 | Data Workspace + Permission Explorer |
| 任务 | 查询账号、角色、权限；查看详情与关联；执行已有用户/角色操作 |
| 数据 | `GET /identity/users`、`/roles`、`/permissions`、详情与关联接口；全部为现有 RBAC 契约 |
| 权限 | `user:read`、`role:read`、`permission:read` 及对应写权限；服务端最终裁决 |
| 非目标 | 不新增权限点、RBAC 模型、认证、批量/导入导出、按用户有效权限聚合（后端未提供） |

## 实际结构

- 单页 h1「用户与权限」；顶部三张可点击摘要：用户总数/启用数、角色总数/内置数、权限总数/受保护数。用户统计使用 `limit=1` 的全量 `total`，不拿当前页条数冒充。
- 统一分段：用户/角色/权限；每个视图保留原有查询、筛选、分页、刷新与写操作。旧的三套页头、指标和独立壳层已移除。
- 左侧列表 + 右侧 Inspector：行可点击/键盘选中；用户详情含最近登录，角色详情含关联用户，权限详情含关联角色。桌面 Inspector 独立滚动，≤1100px 堆叠。
- 关联跳转：用户角色→角色视图、角色成员→用户视图、权限关联角色→角色视图，使用 `?q=&focus=1` 定位筛选结果并自动选中首条。来源查询/筛选/分页/选中/滚动按用户分键写入 sessionStorage（不含令牌/凭据），返回时恢复；不写入 URL。
- 复用 DataTable（新增 selectable/selected 行状态）、DataToolbar、SearchInput、SegmentedFilter、Pagination、RowActionMenu、Drawer、ConfirmDialog、RoleBadgeList；没有新 UI 框架或 Mock 数据。
- 按用户的有效权限聚合不存在于后端契约；检查器不展示假汇总（能力矩阵 BLOCKED）。

## 旧路由与兼容

- `/app/settings` 按权限跳到首个可用视图；三个深链接保持。
- 全局侧栏「用户与权限」入口不变；登录、首页、个人设置、平台设置不受影响。
- 原有用户/角色/权限抽屉与确认流程继续在视图内使用；所有写操作走原 API 与安全规则。