# ADR-0007 · 前端模块边界与状态所有权

状态为 **Superseded**（Frontend 1.0 已归档；由 [ADR-0012](0012-frontend-v2-foundation.md) 取代）。日期为 2026-12-01。

## 上下文

已有文件式路由和业务目录，但此前 feature 之间可自由导入公开入口。根路由在 React effect 中清理共享 QueryClient，身份变化与清理之间存在间隔。旧请求还可在身份变化后返回并触发全局认证处理。

## 决策

保留现有目录，按 App、Modules、Shared 划定职责。App 以显式模块清单验证生成路由和依赖，路由文件继续由 TanStack Router 组装。保留现有工作台导航数据，测试验证与声明中的路由和权限一致。跨模块仅可使用声明过的公开入口，现有 ESLint 与 TypeScript 解析图共同执行门禁。

认证模块负责划分会话生命周期。App 按会话创建 QueryClient。身份变化同步取消旧请求并清空旧缓存，刷新同一身份的访问令牌沿用当前缓存。采用现有 React、Zustand、TanStack Query 与浏览器 AbortSignal，无新增依赖。

## 参考实践与取舍

| 来源 | 应用与取舍 |
|---|---|
| [Bulletproof React](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md) | 作为主要参考，采用 feature 内聚、公开入口和 App 组装。保留已存在且有用途的契约依赖，避免为目录模板移动稳定代码。 |
| [FSD 概览](https://feature-sliced.design/docs/get-started/overview) · [层级](https://feature-sliced.design/docs/reference/layers) | 采用单向依赖、与业务相关的代码归属和显式边界。当前页面直接归属 feature，维持三类职责。 |
| [React 状态结构](https://react.dev/learn/choosing-the-state-structure) · [共享状态](https://react.dev/learn/sharing-state-between-components) | 维持单一所有者和最接近使用者的状态，跨组件共享优先使用现有组合边界。 |
| [TanStack Query v5 查询键](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys) · [取消查询](https://tanstack.com/query/v5/docs/framework/react/guides/query-cancellation) | 用结构化数组表达资源和筛选，按键失效。将组件或 Query 信号同会话信号合并，缓存域由 App 管理。 |
| [TanStack Router v1 路由匹配](https://tanstack.com/router/v1/docs/framework/react/routing/route-matching) · [文件式路由](https://tanstack.com/router/v1/docs/framework/react/routing/file-based-routing) | 把生成路由树作为 URL 真源，检查注册覆盖和同形冲突，匹配优先级由 Router 执行。 |
| [Zustand v5 持久化](https://zustand.docs.pmnd.rs/middlewares/persist) · [Vite 8 构建](https://vite.dev/guide/build) | 沿用现有偏好持久化字段、Vite 配置与加载方式，新增清单为纯元数据。 |
| [ESLint no-restricted-imports](https://eslint.org/docs/latest/rules/no-restricted-imports) | 路径限制适合直接规则，但无法独立检查解析后的整个依赖图。继续用已安装的 Boundaries 插件检查分层，并在 Vitest 中复用 TypeScript 解析别名、路径和循环。 |

锁定版本以 `apps/frontend/package.json` 和锁文件为准。Router 1.170.46、Query 5.108.4、Zustand 5.1.0、Vite 8.4.0 的行为通过已安装包的实现、类型和本地测试核对。

## 后果

模块接入只需修改一份公共模块清单，工作台显示入口仍由导航清单管理。路由与依赖错误可在测试或启动时发现。静态解析边界以及后续引入项目上下文的要求记录在工程规范。

[前端工程规范](../standards/04-FRONTEND-STANDARD.md) · [P055-03 实施报告](../progress/p055-03.md)
