# VERIX 设计规范入口

Frontend 2.0 Phase 01/02/02.5/02.5.1 已验收；Phase 03/03.1/03.2 已验收；Phase 03.3 Modular UI & Spatial Hierarchy 已验收；Phase 04 Design System V2.3 已固化；Phase 05.1 已验收；Phase 05.1.1 已验收；Phase 05.1.2 已验收；Phase 06 已实现；Phase 02.1 Visual Enhancement 已实现；Phase 05–06 个人设置与系统设置已实现，等待人工验收。Frontend 1.0 的 ORBIT V3 已归档，旧页面、组件、Token 和样式不得恢复或搬运复用。

## 设计方向

深岩暖灰 × 矿物陶灰 × 焦糖浓棕 × 电光青柠 × 冰川科技蓝（Color System V2.2）；Modern Modular UI、Bento Grid、五种 Surface 容器、Spatial Hierarchy、轻量时间线；默认深色、支持浅色；低密度、留白优先；简体中文；内嵌式单侧边栏与按需二级导航。避免蓝紫渐变、霓虹、玻璃拟态、堆叠卡片和无意义英文标语。

## 当前入口

| 内容 | 位置 |
|---|---|
| 设计方向与 Token 规范 | [Frontend 2.0 Design System](docs/frontend-v2/01_DESIGN_SYSTEM.md) |
| Color System V2.2 | [色彩系统与对比度](docs/design/FRONTEND-V2-COLOR-SYSTEM.md) |
| 架构与依赖决策 | [ADR-0012](docs/adr/0012-frontend-v2-foundation.md) |
| 组件登记与使用 | [Frontend 2.0 组件清单](docs/design/FRONTEND-V2-COMPONENTS.md) |
| 前端工程规范 | [04 · 前端工程规范](docs/standards/04-FRONTEND-STANDARD.md) |
| Token 源码 | `apps/frontend/src/design-system/styles/tokens.css` |
| 首页 | `/app`（开发栈 `http://127.0.0.1:8080/app`）；Modular Bento：开放式欢迎区、三个指标模块、我的工作、工作动态时间线与最近访问 |
| 全局框架 | `src/layouts/app-shell/`；12px 内嵌布局、248/64px 焦糖侧栏、60px 顶栏与轻量分隔线、面包屑、用户菜单、上下文面板容器 |
| 登录页 | `/login`（开发栈 `http://127.0.0.1:8080/login`） |
| 认证布局 | `src/layouts/auth-layout/`；桌面 42/58，移动端单列，表单最大 420px；Editorial 品牌区 |
| 开发预览 | `pnpm --filter @verix/frontend dev` → `http://127.0.0.1:5173/design`；Docker 开发栈 → `http://127.0.0.1:8080/design` |

## 规则

- 所有颜色、尺寸、圆角、动效通过语义 Token 使用；禁止在页面或组件中硬编码品牌色。
- 公共组件统一从 `@/design-system` 导入；新增/修改组件同步更新 JSON 清单、文档、测试与 Playground。
- 原型先于页面代码；复杂页面、新交互和全局视觉变更取得人工确认后再实施。
- Playground 仅用于开发和设计验收，不是生产业务入口；生产构建不注册 `/design`。
- 登录页与首页已实现；其他业务页面必须同时提供真实路由、真实数据和导航声明后才能加入，禁止用占位页面填充菜单。

旧设计文档（`docs/design/` 下的 Frontend 1.0 记录、P06-FE 系列）仅作历史参考，不构成当前开发依据。