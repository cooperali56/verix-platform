# P06-FE-03 前端资产 V0.1 收口与验收记录

验收入口为 8080 开发环境的「平台管理 → 前端资产」。使用具有 `frontend_asset:read` 的账号登录。[前端资产](http://127.0.0.1:8080/frontend-assets)

## 八个分类与遗留项

| 分类 | 当前完成情况 |
|---|---|
| 资产总览 | 检索并定位资产。展示登记、预览、交互及仅索引组件统计 |
| 设计语言 | 沿用生产 CSS 和主题 Token。支持明暗主题，展示语义色、字体和间距 |
| 组件库 | 18 个共享组件族都有生产组件预览、使用信息、复制示例及 Storybook 关联。其中 16 个可交互，2 个提供静态预览 |
| 布局系统 | 六个可操作示例，覆盖标准管理、仪表盘、主从、开发工作台、文档及全屏画布。提供容器宽度模拟、局部滚动、记录选择和复用代码 |
| 动效系统 | 8 个条目按生产组件或 CSS 展示。弹层通过开合重播，Spinner 和 Skeleton 可控播放。适用的演示可调时长和缓动。进度条展示状态值 |
| 交互模式 | 保留筛选分页，补齐必填校验、Mock 任务进度、成功与失败反馈 |
| 页面范例 | 保留登录和用户列表的隔离预览，其余页面通过索引关联源码及入口 |
| 开发规范 | 八个入口提供双语正文，覆盖模块、复用、Token、布局、交互、动效、测试、登记及 AI Agent |

145 个唯一登记项沿用上阶段口径。组件组 84 项中，18 项可预览，16 项可交互（属于可预览的子集），66 项仅索引。布局示例与运行中的 Mock 不计为新增生产资产。语言及主题组件的公开交互会更改当前浏览器的工作台偏好，界面已提示。

关键路径：[门户](../../../apps/frontend/src/features/frontend-assets/portal.tsx) · [组件演示](../../../apps/frontend/src/features/frontend-assets/component-demos.tsx) · [布局演示](../../../apps/frontend/src/features/frontend-assets/layout-demos.tsx) · [动效](../../../apps/frontend/src/features/frontend-assets/motion-demos.tsx) · [任务演示](../../../apps/frontend/src/features/frontend-assets/task-demo.tsx) · [清单](../p06-fe-01/frontend-asset-manifest.json) · [Storybook](../../../apps/frontend/src/components/ui/shared-assets.stories.tsx)

## 宽度与截图

1920px 下工作台外壳宽 1920px，导航 232px，Copilot 304px，分隔 8px，主区 1376px。Fluid 和 Workspace 页面容器使用全部主区宽度。左右内边距各 40px 后，正文宽 1296px。Dashboard 保留已定义的 1600px 上限。权限矩阵标题移出卡片内边距，Tab、标题和表格从同一基准起排。窄窗口侧栏按现有规则折叠，表格保留局部滚动。

下表为 Chromium 页面容器实测宽度（px）。三个浏览器各验证 48 个页面与窗口组合。矩阵使用 8080 渲染与只读 fixture。

| 页面 | 390 | 768 | 1280 | 1440 | 1920 | 2560 |
|---|---:|---:|---:|---:|---:|---:|
| 前端资产 | 338 | 700 | 776 | 926 | 1376 | 2016 |
| 用户管理 | 338 | 700 | 776 | 926 | 1376 | 2016 |
| 角色管理 | 338 | 700 | 776 | 926 | 1376 | 2016 |
| 权限矩阵 | 338 | 700 | 776 | 926 | 1376 | 2016 |
| 系统监控 | 338 | 700 | 776 | 926 | 1376 | 1600 |
| 审计日志 | 338 | 700 | 776 | 926 | 1376 | 2016 |
| 系统设置 | 338 | 700 | 776 | 926 | 1376 | 2016 |
| VERIX 工作台 | 338 | 700 | 776 | 926 | 1376 | 1600 |

[48 组测量与截图](../../../artifacts/p06-fe-03/widths) · [测量 JSON](../../../artifacts/p06-fe-03/widths/matrix.json)

[总览](../../../artifacts/p06-fe-03/screenshots/overview-1440.png) · [设计语言](../../../artifacts/p06-fe-03/screenshots/design-1440.png) · [组件](../../../artifacts/p06-fe-03/screenshots/components-1440.png) · [布局](../../../artifacts/p06-fe-03/screenshots/layouts-1440.png) · [动效](../../../artifacts/p06-fe-03/screenshots/motion-1440.png) · [交互](../../../artifacts/p06-fe-03/screenshots/patterns-1440.png) · [页面](../../../artifacts/p06-fe-03/screenshots/pages-1440.png) · [规范](../../../artifacts/p06-fe-03/screenshots/guidelines-1440.png)

## 权限与 WebKit

隔离环境中，超级管理员和获得查看权限的非管理员均能看见菜单并直接访问。普通成员看不见菜单，直接访问显示拒绝。各组通过真实登录和身份 API 对照权限，两组非管理员访问角色管理 API 均收到 403。门户资产随静态前端分发，内容为演示资源，无资产数据 API。服务端通过真实身份和角色授权数据授予访问资格。[真实账号九项 JUnit](../../../artifacts/p06-fe-03/real-rbac-junit.xml)

WebKit 颜色对比失败在变更前提交 `fd6c543` 复现。深切浅时，主题属性和背景先更新，部分元素前景短暂仍为上一帧的浅色，axe 读到约 1.1:1。回归测试固定初始主题，并等待前景与背景的计算值匹配后再执行原 WCAG 断言。三浏览器主题回归通过。[变更前证据](../../../artifacts/p06-fe-03/webkit-head-before.json) · [修正后 JUnit](../../../artifacts/p06-fe-03/webkit-theme-junit.xml)

## 工程门禁与剩余验收

- TypeScript、ESLint、Prettier、资产一致性校验、前端生产构建、54 项前端单测和后端单测通过。Storybook 静态构建及 9 项浏览器测试通过。
- 三种浏览器通过 9 项门户流程，包括 0.01ms 的减少动效行为、剪贴板、Mock 表单与任务。组件专项另有 3 项，验证 Dialog 焦点、Escape 关闭及表格空态。
- 视觉候选覆盖组件和布局的深浅主题。隔离 CI 的设置页正式视觉基线 4/4 通过。使用日常 8080 环境时，设置主区和工作台密度与基线存在差异。门户候选在 2026-12-03 获人工批准并纳入正式基线；后续复验见 [扩展实施与验收](playground.md#人工视觉确认)。
- 本地隔离集成复跑退出码 0，三浏览器回归 114/114。首轮全量 CI 的导航测试固定列表缺少已获授权的门户入口，已补充该入口并保留完整列表断言。本机缺少 Gitleaks 和 Trivy，安全扫描待执行。
- 远程 CI 需要获准的分支与提交。当前收口在本地工作区，远程门禁未执行。参考页面请求返回 500，视觉收口使用已验收的 VERIX Token 与现有布局方式。
- Chromium 已验证全屏画布能进入及退出浏览器全屏。深浅主题视觉候选已获人工确认。前端生产构建仍报告入口包超过 500 kB。

[前端静态检查](../../../artifacts/p06-fe-03/frontend-check.log) · [本地 CI](../../../artifacts/p06-fe-03/local-ci.log) · [隔离集成复跑](../../../artifacts/p06-fe-03/ci-integration-rerun.log) · [三浏览器 JUnit](../../../artifacts/p06-fe-03/browser-junit.xml) · [视觉候选](../../../artifacts/p06-fe-03/visual-candidates) · [正式视觉比较](../../../artifacts/p06-fe-03/visual-regression.log)
