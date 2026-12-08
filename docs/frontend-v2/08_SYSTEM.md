# ORBIT 05 — System Console 系统设置中心

日期：2026-12-08
路由：`/app/platform`，默认跳转 `/app/platform/health`；七类深链接保持。
入口：全局侧栏「系统设置」；用户与权限保持独立 `/app/settings/*`，个人设置从头像菜单进入。

## 页面简报

| 项 | 内容 |
|---|---|
| 模式 | System Console（监控 / 配置 / 数据） |
| 用户 | 平台管理员与受授权运维人员 |
| 主任务 | 检查健康、定位异常、查阅审计/任务/调度、修改白名单配置 |
| 默认分类 | 运行状态（有权限时）；无 `system:read` 时按第一个授权分类 |
| 边界 | 仅现有平台 API；不新增接口、权限点、指标采集、任务/调度机制 |
| 主题 | Deep Black 全局 tokens；青柠主操作、蓝色信息、绿色健康、琥珀安全、紫色审计、红色异常 |

## 三种布局

- **运行状态（监控）**：非等宽 Bento。整体健康 + 依赖、任务服务/队列、最近审计事件、授权快捷入口；无历史指标 API，不展示 24h/7d 趋势。
- **系统参数 / 认证与安全（配置）**：主表单 + 右侧配置状态/审计入口；白名单字段；原值→新值差异；版本号；保存确认；409 保留草稿。
- **审计 / 任务 / 调度（数据）**：查询列表 + 右侧固定 Inspector；服务端筛选/分页；真实详情、尝试、结果、取消/重试、调度启停。
- **系统信息**：只读版本/API 版本/公开默认配置。

## 真实边界

- 配置白名单 5 键：`platform_name`、`login_attempts`、`default_theme`、`default_locale`、`default_density`；保存立即生效并由后端缓存失效/审计。
- 登录失败阈值属于安全组，提交 `confirm_security`，影响所有账号登录策略。
- 审计只读；导出仅 `audit:export`，最多 1000 条 NDJSON；无改删入口。
- 任务详情只有 result/attempts，无独立日志 API；不伪造日志文本。
- 调度下次执行使用服务端 `next_run_at`；不在浏览器计算 cron；无新建/删除契约。
- 健康只有当前状态/依赖/任务服务；无历史采样，不画趋势。
- 版本/公开默认值不暴露环境变量、连接串、内部路径。

## 交互

- 分类使用顶部横向 tabs + URL 路由；刷新/返回/书签/权限守卫兼容；局部失败独立恢复。
- 配置差异面板 + 保存确认；保存中禁用；错误保留草稿；409 冲突提示刷新。
- 未保存保护沿用 `useUnsavedChanges`（配置/调度间隔）。
- Ctrl/⌘K 复用 CommandPalette 搜索系统分类；隐藏英文 kicker。
- 表格、抽屉、确认框键盘/焦点/减少动效沿用公共体系。

## 资产

- 页面布局：System Console 顶部横向分类 + 监控 Bento + 配置主/侧栏 + 数据列表/固定 Inspector。
- 复用：Surface、DataTable、DataToolbar、Pagination、Drawer、ConfirmDialog、PageSection、FormField、Alert、StatusBadge、Skeleton、EmptyState、ErrorState、CommandPalette、Toast。
- 未新增第三方依赖；未新增公共组件 API。页面模式已登记在组件清单/布局表。
- 验收：[ORBIT-SYSTEM-01](../progress/orbit-system-01.md)、[能力矩阵](../progress/system-settings-capability-matrix.md)。
