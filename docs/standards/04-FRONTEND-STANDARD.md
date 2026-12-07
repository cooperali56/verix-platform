# 04 · 前端工程规范

VERIX 前端默认遵循 [ORBIT V3 Chromatic](../design/05-UI-DESIGN-SYSTEM.md)。新增、调整或评审界面时先匹配 [页面模式](../design/PAGE-PATTERNS.md)，复用现有壳、组件和语义 Token。新增设计资产按资产登记流程维护，并覆盖双主题、双语、响应式、键盘与业务状态。

## 结构与状态
React + TS strict + Vite；TanStack Router 文件式路由。路由参数、查询参数类型化；过滤、分页等可分享状态优先使用 URL。客户端路由守卫只用于体验，服务端负责真实授权。

路由、feature 与公共层的依赖方向见[架构规范](../architecture/02-ARCHITECTURE.md#依赖方向)。

TanStack Query 管理服务端缓存、重试、失效与轮询；Zustand 按领域管理主题、工作台、面板等客户端状态；React Hooks 管局部状态。禁止在 Store 复制服务器缓存。持久化仅限非敏感偏好；登出清理用户相关状态和缓存。

Axios 统一实例、错误映射、超时及认证；普通 API 通过 feature API 服务和 Query Hooks 调用。SSE/流式响应通过独立适配器（认证方式与安全设计一致）。`openapi-typescript` 生成类型，禁止手改生成文件，CI 对照后端 Schema 验证。

## 组件与复用
shadcn/ui 源码纳入项目，统一公共组件所有权。业务组件复用 DataTable（TanStack Table/Virtual）、Form（React Hook Form/Zod）、WorkspaceLayout/Tabs/Panel、状态反馈、加载/空/错误态。按需建设 Chart（ECharts）、CodeEditor/DiffEditor（Monaco）、工作流画布（React Flow）、RichTextEditor/MarkdownRenderer（Tiptap + react-markdown/remark-gfm/rehype-sanitize）。重型组件路由级懒加载，不在 P0 安装所有业务库。禁止无需求的抽象及同类库重复引入。

开发业务页面前查询[资产清单](../progress/p06-fe-01/frontend-asset-manifest.json)、[公共组件目录](../design/COMPONENTS.md)和[页面模式](../design/PAGE-PATTERNS.md)，选择已实现的 Design Token、组件、布局策略与交互模式。资产门户读取同一份 JSON 清单，Storybook Story 直接引用生产组件；业务 feature 不依赖门户 feature。跨模块复用的新增资产登记唯一 ID、源码路径、状态和使用场景，并提供示例与必要测试。运行 `pnpm --filter @verix/frontend assets:check` 校验 ID、源码、Story 关联及依赖方向。演示数据与业务请求隔离；规划资产须标明状态。

## 工作台
工作台由侧栏、页面标题与必要面包屑、主内容、可调整分栏、Copilot 面板和命令面板组成。管理功能在页面内通过 URL 驱动的 Tab 切换，全局工作台标签及其持久化已移除。侧栏与面板可保存非敏感布局偏好。关键交互验证键盘焦点、快捷键冲突和未保存提醒。见 [导航与项目上下文规范](15-NAVIGATION-AND-PROJECT-CONTEXT.md#平台分组与页面内-tab)。

## 国际化

- 使用 i18next 和 react-i18next。默认 `zh-CN`，支持 `en-US`，切换更新文档 `lang` 并记住用户偏好。
- `apps/frontend/src/i18n/<namespace>/<locale>.json` 按业务模块存放资源。组件通过 `useTranslation` 使用稳定键。共享按钮、反馈、通知和路由错误复用 `common`。
- 用户可见文本必须翻译，涵盖可访问名称、提示、空状态、占位符和错误。品牌、代码和必要的专业术语保留原文。不得用字符串拼接生成句子。用 i18next 插值和复数，日期与数字使用当前语言的 Intl 格式。
- 文案变更同步维护两个语言资源。测试检查键一致性、切换、持久化和有代表性的格式，布局验证覆盖中英文和主题。

## 响应式与密度

布局复用 Design Tokens、Grid、Flexbox 和容器查询。工作台优先保留主内容空间，局部卡片和表格根据可用宽度重排。信息密度提供自动、紧凑、标准、舒适选项。控件保证局部布局与键盘可达，整站禁止通过 CSS zoom 或缩放变换适配窗口。图标使用 SVG。

## 工程检查
pnpm + Node LTS；锁文件纳入版本控制，CI frozen install。ESLint、Prettier、TypeScript strict、react-hooks、jsx-a11y、boundaries。Tailwind 4 插件验证兼容性后才启用。禁止滥用 any、ts-ignore、跳过检查。组件测试、Storybook 双主题故事和视觉回归参照[测试与质量门禁](08-TESTING-STANDARD.md)。

## UX
遵循 [VERIX UI / UX 设计系统](../design/05-UI-DESIGN-SYSTEM.md)。 开发页面前查询[组件目录](../design/COMPONENTS.md)和[页面模式](../design/PAGE-PATTERNS.md)，按[开发与验收清单](../design/UI-DELIVERY-CHECKLIST.md)记录复用方案、必要预览和测试。界面须覆盖错误、权限不足、空数据、慢请求、重复提交、离线或断连，以及键盘操作。

## 实体编号

遵循[全局 ID 规范](12-ID-STANDARD.md)，使用公共组件显示、复制业务编号及按需展开技术 ID。

## 模块边界与接入

| 职责 | 当前所有者 | 允许访问 |
|---|---|---|
| App | `main.tsx`、`app/`、`routes/` 与生成路由树 | 业务公开入口与 Shared。业务页面通过路由组装。 |
| Modules | `features/<id>/` | 同模块实现、Shared、显式依赖的模块公开入口 |
| Shared | `api/`、`components/`、`design-system/`、`hooks/`、`i18n/`、`lib/` | 通用能力。业务翻译资源由 i18n 基础设施加载，资源的业务语义由模块负责。 |

跨模块 API 在 `index.ts(x)` 逐项导出。拥有多个消费方的业务规则继续由所属模块负责。优先采用上层组合、显式 props 和拥有者公开查询，禁止把业务逻辑移到 Shared 隐藏依赖。后端负责强制授权。

接入检查清单：

1. 在 `features/<id>/` 实现功能和公开入口，按实际需求放置页面、API、状态和组件。
2. 在 `routes/` 添加文件路由并执行 `pnpm --filter @verix/frontend routes:generate`。路由通过公开入口接入页面。静态路径优先于动态路径，嵌套 index 与父路由可共享 URL。
3. 在 `app/modules.ts` 声明唯一模块 ID、已有依赖、路由 ID、生成类型约束的权限及可选导航元数据。新增业务路由接入只需手改这一份公共组装文件。侧栏入口由路由声明组装。添加入口时明确业务空间或平台管理归属并维护两种语言的导航资源。见[导航与项目上下文规范](15-NAVIGATION-AND-PROJECT-CONTEXT.md)。
4. 检查路由深链接、刷新与权限行为。声明中的权限元数据对应现有路由或页面守卫。导航和守卫是交互层，后端 API 始终执行真实授权。
5. 执行前端 `check` 与 `test`。架构测试覆盖解析后的相对路径、`@/`、类型导入、重导出和字符串字面量动态导入。计算路径、`import.meta.glob`、非 TS 资源及生成代码需要在代码审查中检查。参数校验器、可选段的交集、带前后缀的动态段和混合大小写规则出现多候选时，补充真实 Router 匹配测试。

## API 与缓存治理

- `api/client.ts` 负责同源 API 路径、认证头、超时、取消及统一错误。业务模块负责 endpoint、生成类型、参数与领域错误展示。公开默认值和登录、刷新、退出、恢复使用独立的客户端入口。认证请求沿既有 Cookie 和 CSRF 规则执行。
- 受保护请求的 401 调用现有刷新流程，403 刷新主体权限。API 层返回映射后的状态及可用的请求 ID。取消保留 Axios 的取消语义。敏感凭据、认证头与可恢复身份的数据仅在必要的内存范围内使用。
- 查询键使用资源前缀、查询类型和可序列化的参数。现有 `identity`、`account`、`system`、`audit`、`tasks` 前缀保持兼容。Mutation 成功后由资源拥有者或公开协作契约失效列表、详情或关联查询。局部编辑副本与服务端缓存分开。
- Query 请求应向 API Client 传递消费方的 `signal`。保护请求绑定发出时的会话，身份变化同步取消 Axios 请求和 SSE，旧响应不进入新会话的缓存或认证处理。UI 的异步后续操作应保持发起时的缓存引用，并在后续调用或外部副作用前确认作用域有效。
- 登录、退出、失效及身份变化更换缓存和受保护页面实例。同身份正常刷新复用当前域。Zustand 保存共享工作台状态和偏好，QueryClient 为服务端数据的单一缓存来源。未来项目上下文进入查询键及生命周期，同样必须由后端校验项目归属。

### 前端资产生命周期

设计和开发前通过资产图库、源码清单及 Storybook 检查可用能力与适用边界。先组合使用现有资产。出现稳定的跨模块需求时，扩展共享组件或将业务专用实现提取到 Shared，由业务模块继续拥有数据合同和业务规则。

新增或变更资产时，维护稳定的资产 ID、实现路径、公共 API、展示状态、可运行示例和适用测试。门户及 Storybook 导入同一生产模块，样例使用确定性的本地数据。废弃时先记录替代资产及影响范围，再迁移实际消费者并在清单中保留变更依据。详见设计规范及前端资产验收清单。
