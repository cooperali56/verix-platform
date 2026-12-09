# VERIX Platform Foundation V1.0 — 验收清单

日期：2026-12-08
总体：**NOT ACCEPTED**。以下为实际状态，不以自动化测试替代人工验收。

| 验收项 | 状态 | 证据/说明 |
|---|---|---|
| 已有平台功能完整闭环 | PARTIAL | 配置/审计/任务/调度/健康/信息闭环；task submit 已接入；SSE/项目边界未完成 |
| 稳定认证与权限 | PASS | 登录/refresh/logout、RBAC、super_admin 配置权限、直接 API 服务端 403 |
| 真实系统配置消费 | PASS（locale PARTIAL） | Theme/Density/PlatformName 真实消费；仅 zh-CN UI |
| 统一公共交互 | PASS（范围） | FocusTrap、菜单键盘、Breadcrumb、快捷键、Tooltip、移动导航、路由 loading |
| 完整异常/状态体验 | PASS（范围） | 403/404/500/offline/401/加载/空/错；完整状态矩阵测试遗留 |
| 可复用 ORBIT 资产 | PARTIAL | 41/5 登记、资产中心；孤儿/重复组件仍待处置 |
| 可交互 Design Lab | PARTIAL | Token/组件/状态/密度/Button Props/资产中心；全部 Props 未完成 |
| Deep Black 视觉体系 | PASS | 5 张必要变更 PENDING_REVIEW；自动化 43 通过 |
| 无明显非预期回归 | PASS（自动） | Chromium 71、Firefox+WebKit 136、视觉 43；人工视觉待确认 |
| 可复现工程/测试基线 | PARTIAL | 代码/测试 SHA 与报告；Linux 视觉 BLOCKED |
| 有效质量/安全/视觉门禁 | PARTIAL | 静态/单测/视觉/axe/对比度通过；Linux/安全扫描/迁移/OpenAPI 未完成 |
| 明确业务边界 | PASS | 项目管理/测试/AI 未进入；项目仅只读首页计数 |
| 后端 80% 覆盖率 | FAIL | 57% |
| 前端建议 80% | FAIL | lines 45.73% |
| Linux 视觉门禁 | BLOCKED | 无 Ubuntu 24.04 x86_64 运行；未复制 macOS |

## 必须完成的人工/外部事项

1. 逐张确认 5 张 PENDING_REVIEW 视觉变更。
2. 在 Ubuntu 24.04 x86_64 运行 Linux visual workflow，审查并纳入 `linux/`。
3. 恢复真实账号 E2E 与隔离 Compose 集成。
4. 执行 Alembic 迁移、OpenAPI 类型再生、安全/依赖扫描。
5. 提升前后端覆盖率并达到约定阈值。
6. 授权 commit/push；当前工作树 78 文件未提交。

**结论：V1.0 尚未通过，不得标记完成。**
