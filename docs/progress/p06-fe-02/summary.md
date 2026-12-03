# P06-FE-02 · 前端资产 V0.1 交付与验收记录

开发入口为 VERIX 8080 → 平台管理 → 前端资产（`/frontend-assets`）。各分类由 `section` 查询参数定位。现有开发环境已加载代码，开发数据库已到 `0010_frontend_asset_permission`。阶段状态为待人工验收，以下列出仍未覆盖的验收项。

## 实施内容

- 总览从清单计算分类数量，按名称、ID、路径和说明检索并跳转到具体资产。设计语言从生产 CSS 读取当前主题的语义色，并展示字体与间距参考。
- 组件目录可浏览所有登记项。Button 支持样式、尺寸、禁用和点击计数，Alert 支持切换错误状态。代码示例可复制。Storybook 新增 Button、Toggle、Tabs、Alert 的生产组件 Story。
- 布局页可切换六种宽度策略。动效页提供 Spinner 和位移过渡的隔离演示，支持播放及调整时长。交互模式页提供本地筛选、分页和模拟提交。页面范例提供登录、用户列表的 Mock 预览及实际页面入口。规范页索引仓库中的开发规则。
- 门户通过独立路由和 `frontend_asset:read` 接入现有 RBAC，默认授权给内置超级管理员。门户在授权组件分支渲染时加载独立前端资源。资产元数据随前端分发，RBAC 控制应用内访问。Storybook 继续用于开发和测试。
- 门户读取一份资产清单。自动校验接入前端 `check`，检查 ID、计数、源码、组件声明、Story 导入及部分依赖方向。仓库工程规范已增加查询、复用和登记要求。

关键路径：[门户](../../../apps/frontend/src/features/frontend-assets/portal.tsx) · [路由](../../../apps/frontend/src/routes/frontend-assets.tsx) · [模块清单](../../../apps/frontend/src/app/modules.ts) · [资产清单](../p06-fe-01/frontend-asset-manifest.json) · [校验脚本](../../../scripts/check-frontend-assets.py) · [权限迁移](../../../apps/backend/migrations/versions/0010_frontend_asset_permission.py)

## 资产统计

| 组 | 调查基线 | 本阶段新增 | 当前 |
|---|---:|---:|---:|
| 共享组件族 | 18 | 0 | 18 |
| 业务组件 | 66 | 0 | 66 |
| 页面 | 16 | 1 | 17 |
| 布局 | 8 | 6 | 14 |
| 动效 | 8 | 0 | 8 |
| 交互模式 | 7 | 0 | 7 |
| Token 组 | 7 | 0 | 7 |
| 规范入口 | 8 | 0 | 8 |
| 合计 | 138 | 7 | 145 |

P06-FE-01 摘要的 123 项是前六类小计。再计入 7 个 Token 组和 8 个规范入口即为 138。Story、Mock 演示和规划项分别记录，计数以有唯一 ID 的实现资产为准。

## 宽度专项

管理页与平台页内 Tab 以前受 72rem 居中上限约束，角色页自身上限为 90rem。现在 Fluid 与 Workspace 使用可用宽度，Dashboard 使用自适应网格，Reading 与 Form 保持左对齐并限制宽度，Centered 可显式用于独立场景。用户、角色采用 Fluid，系统配置采用 Workspace，工作台偏好采用 Form。[样式](../../../apps/frontend/src/design-system/styles.css) · [页面模式](../../design/PAGE-PATTERNS.md)

Chromium 在 390、1024、1280、1440、1920、2560px 采样，门户左边缘与主工作区对齐，主区占用可用宽度且无文档横向溢出。1920px 时主区实际宽 1376px，重建旧规则时内容容器为 1152px，左右各余 112px。以下旧规则对比在当前页面临时注入旧 CSS，由浏览器截图。门户在历史版本中尚未存在。

[宽度测量](../../../artifacts/p06-fe-02/screenshots/widths.json) · [旧规则对比](../../../artifacts/p06-fe-02/screenshots/layouts-1920-reconstructed-baseline.png) · [当前 1920px](../../../artifacts/p06-fe-02/screenshots/layouts-1920.png)

## 浏览器截图

[资产总览](../../../artifacts/p06-fe-02/screenshots/overview-1440.png) · [设计语言](../../../artifacts/p06-fe-02/screenshots/design-1440.png) · [组件库](../../../artifacts/p06-fe-02/screenshots/components-1440.png) · [布局系统](../../../artifacts/p06-fe-02/screenshots/layouts-1440.png) · [动效系统](../../../artifacts/p06-fe-02/screenshots/motion-1440.png) · [交互模式](../../../artifacts/p06-fe-02/screenshots/patterns-1440.png) · [页面范例](../../../artifacts/p06-fe-02/screenshots/pages-1440.png) · [开发规范](../../../artifacts/p06-fe-02/screenshots/guidelines-1440.png)

截图由 Chromium 渲染 8080 环境页面，身份使用测试 fixture。截图及 JUnit 位于本地 `artifacts/`。

## 验证及验收缺口

- 本地前端静态检查、生产构建、54 项单元测试、Storybook 构建及 6 项 Storybook 浏览器测试通过。Chromium、Firefox、WebKit 门户共 9 项通过，含 Chromium 剪贴板内容检查。门户与工作台合计 32/33 通过，WebKit 工作台主题用例在 axe 颜色对比检查失败，单独复跑重现。尚未确认与本次变更的关系。后端权限相关测试 14 项通过，开发数据库只读查询确认默认权限仅授予内置超级管理员角色。
- Chromium 覆盖有权限加载、无权限隐藏导航与直接访问拒绝，以及演示交互期间无业务写请求。真实账号登录对照、远程 CI、用户/角色/系统设置同窗口矩阵及正式视觉基线验收待补。
- 门户当前深度集中在 Button、Alert 和两个页面预览。清单中其余条目以资产索引为主。全屏画布、主从布局独立预览、生产动效逐项调参、表单校验及异步任务演示、规范正文阅读待补。
- 构建保留入口包超过 500 kB 的提示。一次完整开发栈重建遇到 npm registry 重试，现有前端容器的源码与清单挂载已通过 8080 浏览器验证。远程设计参考页面的网页工具请求失败，实施以仓库设计规范为准。

[前端 JUnit](../../../artifacts/frontend/junit.xml) · [三浏览器 JUnit](../../../artifacts/p06-fe-02/browser-junit.xml) · [门户浏览器测试](../../../apps/frontend/e2e/frontend-assets.spec.ts)
