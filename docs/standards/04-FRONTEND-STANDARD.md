# 04 · 前端工程规范

本文件处于 Frontend 2.0 过渡期。Frontend 1.0 的 ORBIT 设计体系、文件式路由、旧组件与资产清单已随 Phase 00 归档；新的工程规范由 Phase 01 的 ADR 固化。当前权威输入是 [Frontend 2.0 执行包](../frontend-v2/README.md)、[Design System](../frontend-v2/01_DESIGN_SYSTEM.md) 与 [工程架构](../frontend-v2/02_ARCHITECTURE.md)。

## 当前状态

- `apps/frontend/` 只保留最小占位入口、Vite/TypeScript/ESLint/Prettier/Vitest 工具链和 OpenAPI 生成类型。
- 不新增业务页面、路由、布局、组件、状态仓库或 UI 依赖；Phase 01 获授权前不得进入设计系统或登录页实现。
- 旧页面、旧样式、旧测试、Storybook、E2E 与视觉基线不得恢复、改名迁移或作为新页面参考。

## 不变约束

- 使用仓库锁定的 Node.js、pnpm 与 React/TypeScript 工具链；依赖变更必须更新 `pnpm-lock.yaml`，CI 使用 frozen install。
- TypeScript 保持 strict；禁止用 `any`、`@ts-ignore` 或跳过检查掩盖问题。ESLint、Prettier、类型检查与构建必须真实通过。
- API 契约来自后端 OpenAPI。`apps/frontend/src/api/generated/schema.d.ts` 由 `make api-generate` 生成，禁止手改；`make api-check` 验证漂移。
- 前端只调用真实后端契约，不虚构数据、权限或入口。客户端路由与界面守卫只用于体验，后端始终执行最终授权。
- 认证、Cookie/CSRF、令牌刷新和权限规则沿用后端现状；未经批准不得改变安全机制。
- 用户可见文案使用简体中文，涵盖提示、错误、占位符与无障碍名称；品牌、代码和必要技术术语可保留原文。是否恢复双语由 Phase 01 决策。
- 视觉方向遵循曜石黑 × 鼠尾草绿、默认深色、浅色可切换、低密度与单侧边栏；具体 Token、组件和响应式策略在 Phase 01 统一定义。
- 原型先于页面代码；复杂页面、新交互和全局视觉变更须取得人工确认。不得通过更新截图基线掩盖视觉差异。

## 待 Phase 01 固化

目录结构与模块公开入口、路由方案、服务端缓存与客户端状态、组件与 Token 清单、多语言方案、单元/集成/E2E/视觉门禁、组件与资产登记流程。上述内容确认前，不以旧规范或旧实现作为默认答案。

## 工程检查

```sh
pnpm --filter @verix/frontend check
pnpm --filter @verix/frontend test
pnpm --filter @verix/frontend build
make api-check
```

无法执行的检查须标记 NOT RUN 并说明原因。详见[测试与质量门禁](08-TESTING-STANDARD.md)。