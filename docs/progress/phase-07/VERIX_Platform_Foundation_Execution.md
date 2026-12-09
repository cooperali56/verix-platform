# VERIX Platform Foundation V1.0 — Execution State

日期：2026-12-08
恢复入口：本文件；收到“继续”时先读本文件与 `git status`。
当前分支：`feat/frontend-v2`
当前 HEAD：`d9bef3e`（Phase 07.0.1 收尾）
工作树：clean（本阶段开始前）

## 阶段状态

| 阶段 | 状态 | 说明 |
|---|---|---|
| 07.0.2 配置契约 | PASS | 统一配置消费、主题/密度/平台名、权限语义；102 单元、70 Chromium、32 跨浏览器、43 视觉；PARTIAL locale/无个人密度 |
| 07.1 全局交互 | PASS（范围） | FocusTrap/菜单方向键/Breadcrumb/快捷键/移动导航/Tooltip 完成；页面路由已改为 lazy + Suspense loading；Popover/通用 Select 由现有菜单/原生控件覆盖 |
| 07.2 全局状态 | PASS（范围） | StatusPage 403/404/500/offline、offline banner、路由 500、401 过期、加载/空/错；完整状态矩阵测试仍为遗留 |
| 07.3 Design Lab | PARTIAL | Playground 已有 Token/组件/状态、密度、Button Props、41 组件资产中心；全部组件 Props/成熟度流程仍 TODO |
| 07.4 视觉一致性 | PARTIAL | Chart Tokens；非 Token 字号 155→34、直接颜色 14→3；新增视觉例外白名单；重复组件/全页面治理未完成 |
| 07.5 功能/权限闭环 | PARTIAL | task submit 已接入并测试；SSE/真实账号/项目边界未执行 |
| 07.6 全平台回归 | PARTIAL | Chromium 71/3 skip、Firefox+WebKit 136/12 skip、视觉 43；主 JS 543→488 kB；Linux/覆盖率 80%/安全/迁移未完成 |
| Linux 视觉门禁 | BLOCKED | Ubuntu 24.04 x86_64 环境缺失；P0 |

## 约束

- 不引入新状态库/国际化框架/UI 框架；复用现有 React/Vite/CSS Modules/Fetch/Context。
- 不修改已验收页面设计语言；配置消费带来的必要可见变化单独记录。
- 新阶段改动默认不 commit/push；仅记录工作树，等待授权。
- 不伪造测试、接口、配置、视觉结果。

## Phase 07.0.2 任务清单

- [x] T0702-A 配置契约矩阵
- [x] T0702-B 统一配置消费层
- [x] T0702-C default_theme 消费
- [x] T0702-D default_locale 真实支持范围/回退（PARTIAL）
- [x] T0702-E default_density 消费
- [x] T0702-F platform_name 消费
- [x] T0702-G config:update / super_admin 前端契约
- [x] T0702-H 保存与生效行为
- [x] T0702-I 单测/E2E/静态/构建/视觉差异
- [x] T0702-J 两份报告 + 状态更新

## Phase 07.1 任务清单

- [ ] FocusTrap 并接入 Drawer/ConfirmDialog/UserMenu/RowActionMenu/移动 Sidebar
- [ ] 菜单 Arrow/Home/End
- [ ] Breadcrumb 当前页
- [ ] 快捷键统一注册
- [ ] Tooltip/Popover/Select 基础件（按真实需求）
- [ ] 路由过渡/焦点恢复回归

## 当前测试

- 单元 105（23 文件），前端覆盖 lines 46.06%、statements 44.31%、branches 38.41%、functions 42.35%。
- Chromium 71 passed / 3 skipped；Firefox+WebKit 全量 136 passed / 12 skipped；视觉 43（5 张必要变更，仍 PENDING_REVIEW）。
- 后端 33/57%。
- 构建 JS 551.85 kB / gzip 164.77 kB；CSS 161.66 kB / gzip 24.17 kB。
- Phase 07.0.2 报告：`VERIX_Phase0702_Foundation_Contract.md`；契约矩阵：`VERIX_Configuration_Contract_Matrix.md`。

## 交付报告

- `VERIX_Platform_Foundation_V1.0_Report.md`
- `VERIX_Platform_Foundation_Acceptance.md`

## 工作树状态

Phase 07.0.2 + 07.1/07.2/07.4/07.5 部分代码/测试/文档未提交（43 文件）；当前 worktree 含变更，未授权 commit/push。Linux 视觉仍 BLOCKED。
