> **历史文档（Frontend 1.0）。** Frontend 2.0 Phase 00 已归档并删除旧 UI，本文仅作历史参考，不构成当前开发依据。当前规范见 [Frontend 2.0 执行包](../frontend-v2/README.md)。

# VERIX 页面模式指南

开发前选择最相近的模式，沿用既有工作台布局、导航与 Token。将权限、远端请求和业务决策留在所属 feature。以下结构可直接组合使用。

## 页面宽度策略

工作台页面以 `page` 提供统一内边距，再按内容用途显式增加一种宽度类。主内容随可调整面板的可用宽度变化；表格和矩阵继续在各自命名区域内横向滚动。

| 类名 | 用途 | 当前参考 |
|---|---|---|
| `page-layout-fluid` | 用户、角色、任务、审计等列表和数据管理页，占用主区可用宽度 | [用户管理](../../apps/frontend/src/features/accounts/users-page.tsx) |
| `page-layout-dashboard` | 概览页，宽度上限 100rem，配合 `dashboard-grid` 自适应排列卡片 | [工作台](../../apps/frontend/src/features/workbench/overview.tsx) |
| `page-layout-reading` | 简短说明、文档和状态页面，正文区域左对齐并限制宽度 | [无权访问](../../apps/frontend/src/features/auth/access-denied.tsx) |
| `page-layout-form` | 设置、个人资料等表单页，左对齐并限制表单区域宽度 | [系统设置](../../apps/frontend/src/features/settings/index.tsx) |
| `page-layout-workspace` | 配置和多面板工作区，占用主区可用宽度 | [配置管理](../../apps/frontend/src/features/configuration/index.tsx) |
| `page-layout-centered` | 登录等独立场景，需要主动选择居中 | 预留策略；现有登录使用独立的 `login-layout` |

宽度类定义在 [styles.css](../../apps/frontend/src/design-system/styles.css)。`page-layout-centered` 仅提供独立场景的选择，不作为管理页默认值。平台管理内容沿用共享边距，页面入口统一位于全局侧栏。

## 页面结构模式

| 模式 | 可复用结构 | 在仓库中参考 |
|---|---|---|
| 列表管理页 | 页面标题和主操作 → 有标签的筛选 → 加载、错误或结果 → 表格与分页。用 `DataTable` 的命名滚动区域展示简单列表。筛选生效时重置分页，保留窗内可达性 | [用户管理](../../apps/frontend/src/features/accounts/users-page.tsx)、[审计中心](../../apps/frontend/src/features/audit/index.tsx) |
| 详情页 | 标题和状态 → 核心信息 → 次要字段与历史 → 允许的操作。用 `dl` 展示字段，按需使用 `BusinessNumber`、`TechnicalID`、`DiffEditor`。保留加载、找不到和无权场景 | [任务详情](../../apps/frontend/src/features/tasks/details.tsx)、[审计中心](../../apps/frontend/src/features/audit/index.tsx) |
| 新建与编辑页 | 标题与必要说明 → 已关联的字段标签 → 字段、错误与提交区。轻量事务可以用 Dialog，长表单可用独立页面。保留提交状态、服务端错误和焦点恢复 | [角色编辑](../../apps/frontend/src/features/roles/role-dialog.tsx)、[用户管理](../../apps/frontend/src/features/accounts/users-page.tsx) |
| 配置管理页 | 标题与权限 → 按用途分区 → 当前值与有效值 → 保存及结果反馈。采用现有未保存提醒、并发冲突和恢复路径 | [系统设置](../../apps/frontend/src/features/configuration/index.tsx) |
| 概览页 | 标题与简介 → 高优先级入口 → 摘要、健康或最近结果。说明刷新及异常状态，低权限时按页面既有规则隐藏数据 | [工作台](../../apps/frontend/src/features/workbench/overview.tsx)、[系统健康面板](../../apps/frontend/src/features/system/index.tsx) |

## 管理页中的关联视图

需要在同一管理领域切换功能时，在主内容区使用页内 Tab，链接到已有路由或查询参数及片段。保留各视图的筛选与权限守卫。平台管理页头使用当前视图的标题，左栏标记同一视图为选中。当前项由 URL 决定，移动端仍须能用键盘到达每个可访问入口。全局工作台偏好不保存页面标签列表。 [导航规范](../standards/15-NAVIGATION-AND-PROJECT-CONTEXT.md#平台分组与页面内-tab)

## 列表模式起点

```tsx
<div className="page">
  <header className="flex flex-wrap items-start justify-between gap-3">
    <div>
      <h1 className="page-title">{t('title')}</h1>
      <p className="page-description">{t('description')}</p>
    </div>
    <Button onClick={openCreate}>{t('create')}</Button>
  </header>
  <section className="page-section" aria-label={t('results')}>
    <DataTable
      label={t('results')}
      columns={columns}
      rows={rows}
      rowKey={(row) => row.id}
      empty={t('empty')}
    />
  </section>
</div>
```

调用方按真实状态替换结果区域，可用 `LoadingState`、`ErrorState` 和 `EmptyState`。分页沿用审计或任务页模式，接入实际 API 约定。示例中的 `t`、`columns`、`rows` 和 `openCreate` 由 feature 提供。

[列表模式 Storybook](../../apps/frontend/src/components/ui/list-management.stories.tsx) 提供正常、加载、空、失败状态与键盘操作示例。其它组件入口见[公共组件目录](COMPONENTS.md)。

## ORBIT 新页面复用规则

| 任务 | 起点 | 版式规则 |
| --- | --- | --- |
| 工作台与概览 | [工作台](../../apps/frontend/src/features/workbench/overview.tsx) | 主任务和关键状态用 7:5 Bento，次要入口用三列，窄容器按阅读顺序堆叠。 |
| 资产、编辑与探索 | [前端资产](../../apps/frontend/src/features/frontend-assets/portal.tsx) | 分类和检索紧随页头。宽屏将索引与预览并排，窄屏保留可滚动分类并堆叠内容。预览、源文件与适用规则放在同一资产上下文。 |
| 数据管理与表单 | 本文的列表、详情和配置模式 | 共享标题与工具栏对齐，保持操作顺序，表格自身负责横向滚动。表单保持阅读宽度。 |

应用框架、权限导航、主题与命令面板从 App 继承。页内 Tab 维护可分享的 URL 状态和正确的焦点路径。业务组件使用共享语义 Token，ORBIT 场景色用于区分区域，健康、警告和失败使用语义色加文字。点阵、局部光感和轨道保留给品牌与预览区域。动态视觉遵守减少动态效果偏好。

优先在前端资产中查组件、交互模式与深链接。登记新的可复用资产时记录负责人模块、稳定 ID、源码、支持状态和验证。演示数据标注来源并隔离写入。验收时比较同一视口的深浅主题，检查中英文、窄屏、键盘焦点、权限和空白或异常状态。视觉基线由人工确认后更新。

## ORBIT Home 与全局外壳

认证路由通过 [GlobalAppShell](../../apps/frontend/src/features/workbench/shell.tsx) 组装顶部工具栏、全局侧栏与命令面板。桌面侧栏为单一纵向导航：工作区入口置顶，平台管理与开发工具作为可折叠域，平台管理域内按身份与权限、系统设置分组展示子入口，进入所属页面时自动展开。进入项目后追加项目概览入口。窄屏通过顶栏按钮打开同一导航抽屉。标题和入口从模块声明及当前路由读取。

[OrbitHomeLayout](../../apps/frontend/src/design-system/orbit-home-layout.tsx) 接收 `heading`、`hero`、`recent`、`metrics`、`workspace` 和 `status` 插槽。生产首页在对应槽位接入项目列表、权限、最近访问、资产数量和服务状态，指标及卡片与平台管理复用组件。「前端资产 → 页面模板 → ORBIT Home」展示母版布局并链接到正式首页。

## ORBIT 平台管理布局模板

[平台管理布局模板预览](http://127.0.0.1:8080/frontend-assets?section=pages&asset=page.template.platform)位于「前端资产 → 页面模板」，覆盖四个模块。预览中的记录、健康状态和配置是本地示例，可切换正常、加载、空和异常状态。

使用 [PlatformManagementLayout](../../apps/frontend/src/design-system/platform-management-layout.tsx) 提供模块标题、左侧目录和内容，说明、页头操作和工作区工具栏均按需传入。页头使用附件的深色轨道横幅与 ORBIT Token。桌面使用全局图标栏和页内模块目录，右侧工作区包含横幅及当前视图。指标放在结果之前，筛选靠左、主要动作靠右。内容区只渲染结果、详情或表单，业务视图复用统一内边距，不再另外套一层页面容器。加载、空或失败反馈留在内容区。窄内容区按模块标题、目录、工具栏、内容依次堆叠，只有表格或矩阵区域横向滚动。

| 模块 | 左侧目录 | 右侧模式 |
|---|---|---|
| 身份与权限 | 用户管理、角色管理、权限矩阵 | 列表与详情、角色目录与权限详情、宽表对照 |
| 系统运维 | 系统监控、执行记录、定时调度 | 健康与版本摘要、筛选与记录表格、调度表格与编辑 |
| 审计日志 | 操作日志、登录日志、安全事件 | 筛选、记录表格、分页与事件详情 |
| 系统设置 | 平台基础、安全策略、用户默认值 | 局部表单、保存和操作反馈 |

复用 DataTable、Dialog、反馈组件、现有 Token 及容器断点。业务路由、授权、真实查询、变更确认和状态处理由所属模块负责。正式管理页共用该模板，资产预览演示各类组合。

```tsx
<PlatformManagementLayout title={t('title')} navigation={navigation}>
  <MetricCard label={t('total')} value={total} icon={Users} />
  <ManagementFilterBar label={t('filters')} actions={resetButton}>
    {filters}
  </ManagementFilterBar>
  {results}
</PlatformManagementLayout>
```

有详情的列表可用 `DialogContent placement="inline-end"`，状态使用 `StatusLabel`。表单和监控页可直接放置表单或健康卡片。附件中的全局导航、批量操作、导出、活动记录与卡片视图属于设计参考，页面按已有业务能力选择内容。

## 模块入口与页面展示

| 区域 | 页面入口 | 展示模式 |
|---|---|---|
| 工作台 | `/` | 概览与快捷操作。健康摘要的详情入口指向系统监控 |
| 项目 | `/projects`、`/projects/:projectId` | 项目列表及项目概览 |
| 身份与权限 | `/identity/users`、`/identity/roles`、`/identity/permissions` | 顶部显示当前视图标题，左侧导航列出有权访问的管理模块，右侧直接显示对应操作与内容，用户列表打开右侧详情面板，角色目录与选中角色并排，矩阵使用固定表头和首列的独立表格 |
| 系统运维 | `/platform/tasks`、`/platform/monitoring`、`/platform/tasks?view=schedules` | 系统监控、执行记录和定时调度使用同组页内 Tab。健康与版本信息集中在监控，执行记录沿用筛选、结果表格、分页布局 |
| 审计与平台配置 | `/platform/audit`、`/platform/settings` | 审计按操作日志、登录日志、安全事件分组，复用筛选与结果表格。系统设置集中管理平台基础、安全策略和用户默认值 |
| 个人中心 | `/account/profile`、`/account/preferences` | 个人中心承载账号与安全，页头链接至界面偏好。主题、语言和密度集中在界面偏好页，仅影响当前设备 |
| 开发工具 · 前端资产 | `/frontend-assets?section=components` 等 | 目录与预览。组件库提供基础示例入口，`/components` 保留原地址 |
| 账号入口 | `/login`、`/recover` | 共享品牌头部、主题与语言入口和表单容器。登录和恢复分别处理自己的表单、错误及完成状态 |
