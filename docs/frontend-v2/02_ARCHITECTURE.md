# Phase 01 — 前端工程架构

## 选型原则
先确认真实框架、包管理器、运行时、构建和后端契约，再形成简短 ADR。若现有框架可满足需求，保留成熟工具链但不复用旧 UI。若需新选型，候选 React + TypeScript + Vite，React Router、CSS Variables（可结合 Tailwind）、Radix/shadcn 基础组件、TanStack Query、Zustand（确需共享 UI 状态时）、React Hook Form/Zod、Lucide、Vitest/Playwright。仅按当前阶段安装依赖，不擅自迁移整个仓库或安装未经评估的最新版；与仓库现有工具链兼容，锁定版本。后续表格/图表/编辑器/编排库按需评估。

## 建议结构（按实际仓库调整）
```
frontend/src/
  app/             # 启动、Provider、路由、访问守卫
  design-system/   # tokens、themes、primitives、components
  layouts/         # auth、standard；其他布局按需建设
  modules/         # auth、home；后续逐模块扩展
  shared/          # API、类型、通用工具
  assets/          # 品牌原始资源
frontend/tests/    # 单元、集成、E2E、视觉基线
```
应用层负责组合；业务模块可以依赖设计系统与共享层；共享及设计系统不得反向依赖业务模块。模块对外暴露明确入口，禁止跨模块引用私有实现。

## 基座最小能力
- 应用入口与错误边界、主题初始化及持久化；防止主题加载闪烁；可访问焦点。
- API 客户端基于已存在契约，统一基础地址、错误、取消请求、会话过期处理；不得在浏览器中硬编码服务端密钥。
- 路由入口、认证状态及访问守卫；角色和权限最终由后端校验。登录会话与 token/cookie 策略遵循后端；不得擅自改认证协议。
- 统一公共状态及中文反馈；客户端状态与服务端缓存分离。工作空间/AI 上下文契约可登记，不提前构建复杂状态系统。
- lint、typecheck、build、测试命令按仓库约定；基座最小预览与检查可运行。
- 日后 AI 的三种交互共用任务、上下文、执行状态、审核、结果协议；第三方工具/模型由后端统一适配。当前不实现 AI 中心或任何非目标页面。
