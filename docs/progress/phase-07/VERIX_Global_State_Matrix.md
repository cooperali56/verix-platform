# VERIX 全局页面状态矩阵

日期：2026-12-08
范围：403、404、500、网络异常、登录过期、加载、骨架屏、空数据、无搜索结果、无权限、局部失败、操作成功/失败及全局异常。
证据：源码路径、现有单测/E2E；未执行的标记未验证。
状态：READY / IMPROVE / MISSING / DUPLICATE / BLOCKED / EXCLUDED。

## 1. 状态总览

| 状态 | 触发/覆盖 | 当前 UI | 恢复方式 | 测试证据 | 状态 | 问题/建议 |
|---|---|---|---|---|---|---|
| 403 无权限 | `RequirePermission`；Access/平台页内 403 | EmptyState “没有访问权限”/无权限查看 | 换账号/管理员授权；部分页无返回 | `permission-guard.test.tsx`、`settings.spec.ts`、`users.spec.ts` | READY | 页面级 403 文案不统一；可提供统一 Forbidden 状态 |
| 404 路由不存在 | `*` → NotFoundPage | “页面不存在”+返回基座 | Link `/` | 无专门 E2E；路由兜底 | READY | 缺 404 单测/E2E |
| 404 资源不存在 | 页面 API 404 → ErrorState（如详情） | 请求失败 | 重试/返回 | 页面级 | READY | 无统一“资源不存在”语义 |
| 500 服务端 | API 500 → 页面 ErrorState；未捕获渲染 → RouteErrorBoundary | 通用“页面加载失败/请求失败” | 重试/返回基座/重新加载 | `home.spec.ts`、`users.spec.ts`、`error-boundary.test.tsx` | IMPROVE | 无独立 500 页面/错误码语义 |
| 网络离线 | `apiClient` fetch 失败 → ApiError network | ErrorState/Alert “网络连接失败” | 重试 | `api-client.test.ts`、`login-page.test.tsx`、`login.spec.ts` | READY | 无全局 offline 侦测/banner |
| 请求超时 | `AbortSignal.timeout(15s)` → ApiError timeout | 错误提示 | 重试 | `api-client.test.ts` | READY | 无全局网络状态 |
| 登录过期 | refresh 401 → anonymous(expired) → `/login` | 登录页过期提示 | 重新登录 | `auth-session.test.ts`、`login-page.test.tsx` | READY | 无独立会话过期弹层（重定向模式可接受） |
| 认证状态未知 | RequireAuth unknown | Spinner “正在确认登录状态” | 自动 refresh | `guard.test.tsx` | READY | 无路由骨架（spinner） |
| 页面加载 | 页面 useApiResource loading | Skeleton/Spinner | 自动 | 页面 E2E | READY | 应用路由同步 import；无切换 loading |
| 骨架屏 | 17 个文件使用 Skeleton | 文本/圆形/矩形/多行 | — | `feedback.test.tsx` | READY | 各页骨架粒度不统一 |
| 空数据 | EmptyState 15 文件 | 标题/说明/可选动作 | 清筛选/创建 | 页面 E2E | READY | 文案/动作不统一 |
| 无搜索结果 | 列表/CommandPalette | 空态/“没有匹配的入口” | 清搜索 | `command-palette.test.tsx`、Access E2E | READY | 平台审计无跨字段搜索 |
| 局部失败 | Home 各卡、Access 摘要、System health 各面板 | 局部 ErrorState/不可用 | 单块重试 | `home-page.test.tsx`、`home.spec.ts`、平台 E2E | READY | 局部失败模式不统一（卡片/面板/Toast） |
| 操作成功 | 写操作后 Toast | success toast | 自动消失 | 页面 E2E | READY | 无 hover/focus 暂停；无统一 action result |
| 操作失败 | API 错误 → Alert/Toast/ErrorState | danger/warning | 重试/保留输入 | 页面 E2E | READY | 三种模式并存；需状态契约 |
| 409 冲突 | 配置/调度/用户/角色 | 页面错误提示/保留草稿 | 刷新/重试 | `settings.spec.ts` 409 测试、Access E2E | READY | 各页冲突文案/重试策略不同 |
| 422 校验 | 后端/前端表单 | FormField error/Alert | 修正 | 登录/账号/角色/配置 | READY | 前端无统一 schema，页面各自校验 |
| 请求取消 | `useApiResource` AbortController | 忽略 aborted | 自动 | `use-api-resource` 使用处 | READY | 无显式测试 |
| 应用渲染崩溃 | AppErrorBoundary | “应用出现异常”+重新加载 | reload | `error-boundary.test.tsx` | READY | 无错误上报/requestId |
| 路由渲染/加载崩溃 | RouteErrorBoundary | “页面加载失败”+返回基座 | Link | 无专门 E2E | READY | 没有 500/404 区分 |
| 离线/断网恢复 | 无全局监听 | — | — | — | MISSING | 07.2 |
| 全局会话过期弹层 | 无 | 重定向登录 | — | — | MISSING（可选） | 07.2 决策 |
| 全局 action pending | 页面局部 loading | Button loading/disabled | 自动 | 页面 | IMPROVE | 无统一 mutation 状态/重复提交防护契约 |
| 全局错误码映射 | `ApiError`/`userMessage` | 各页文案 | — | `errors` 测试 | READY | 业务错误码未统一目录 |

## 2. 状态组件与现有 API

- `EmptyState`：15 文件；支持 icon/title/description/action/compact。
- `ErrorState`：15 文件；支持 requestId/retry/action；无 500/403 专用 variant。
- `Skeleton`：17 文件；reduced-motion。
- `Spinner`：路由 loading、Auth/Permission guard、登录。
- `Alert`：登录/账号/配置；`Toast`：全局成功/失败。
- `ApiError`：status/code/requestId；`useApiResource` 统一 loading/error/data/reload/abort。

## 3. 缺口与建议

1. 新增统一 `StatusPage`（403/404/500/offline）或扩展 ErrorState 的 status-code 语义；不要把 500 伪装成“页面加载失败”。
2. 增加全局 online/offline 监听 + 可重试 banner；不要把网络错误只留给单页。
3. 明确 session 过期交互：重定向（现有）或全局弹层；保持一个策略。
4. 统一局部失败：卡片/面板/摘要均使用同一 `SectionError` 规则，避免 Toast/Alert/ErrorState 三套。
5. 建立状态矩阵测试：每个主页面至少覆盖 loading/empty/error/403/partial；每个 mutation 覆盖 success/409/422/network。
6. 404 页面加 E2E；500 加页面级 E2E；离线/超时加 Playwright `setOffline`。

## 4. 不进入本阶段

- 不引入新的状态管理库/查询库；先统一现有 `useApiResource` 与 Context。
- 不新增业务页面的错误恢复流程；仅建设公共状态能力。
- 不伪造“服务端 500 详情”；requestId 来自真实响应。
