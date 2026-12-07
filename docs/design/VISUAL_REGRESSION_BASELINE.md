# VERIX Visual Regression Baseline — Phase 04

基线日期：2026-12-07。环境：macOS Darwin + Playwright Chromium/Firefox/WebKit；视觉项目 Chromium。

Phase 04 基线 15 张；Phase 05.1/05.1.1 用户管理 9 张；Phase 06 角色/权限 6 张；Phase 02.1 按 Color System V2.2 重生成；Phase 05–06 设置中心新增 13 张，共 43 张。

## 覆盖

| 页面 | 基线 |
|---|---|
| 登录 | `login-desktop-dark/light.png`、`login-mobile-dark/light.png` |
| 首页 | `home-1440-dark/light.png`、`home-1920-dark/light.png`、`home-tablet-dark.png`、`home-mobile-dark.png`、`home-empty-dark.png`、`home-collapsed-dark.png`、`home-menu-open-dark.png` |
| 设计系统预览 | `design-playground-dark/light.png` |
| 用户管理 | `users-1440-dark/light.png`、`users-mobile-dark.png`、`users-create/detail/edit/confirm/empty/collapsed-dark.png` |
| 角色管理 | `roles-1440-dark/light.png`、`roles-create-dark.png` |
| 权限管理 | `permissions-1440-dark/light.png`、`permissions-detail-dark.png` |
| 个人设置 | `settings-personal-1440-dark/light.png`、`settings-security-dark.png`、`settings-preferences-dark.png`、`settings-sessions-dark.png`、`settings-access-dark.png` |
| 平台设置 | `settings-system-1440-dark/light.png`、`settings-audit-dark.png`、`settings-tasks-dark.png`、`settings-schedule-dark.png`、`settings-health-dark.png`、`settings-about-dark.png` |

路径：`apps/frontend/e2e/visual-baselines/darwin/`。

## 验证

```sh
make visual
# 或
pnpm --filter @verix/frontend exec playwright test --project=visual
```

基线仅由设计/视觉变更批次更新；功能变更不得随意刷新截图。Linux 基线暂未建立。
