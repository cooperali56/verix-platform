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

宽度类定义在 [styles.css](../../apps/frontend/src/design-system/styles.css)。`page-layout-centered` 仅提供独立场景的选择，不作为管理页默认值。平台页内 Tab 与内容共用 `page-gutter`，不会再使用单独的居中上限。

## 页面结构模式

| 模式 | 可复用结构 | 在仓库中参考 |
|---|---|---|
| 列表管理页 | 页面标题和主操作 → 有标签的筛选 → 加载、错误或结果 → 表格与分页。用 `DataTable` 的命名滚动区域展示简单列表。筛选生效时重置分页，保留窗内可达性 | [用户管理](../../apps/frontend/src/features/accounts/users-page.tsx)、[审计中心](../../apps/frontend/src/features/audit/index.tsx) |
| 详情页 | 标题和状态 → 核心信息 → 次要字段与历史 → 允许的操作。用 `dl` 展示字段，按需使用 `BusinessNumber`、`TechnicalID`、`DiffEditor`。保留加载、找不到和无权场景 | [任务详情](../../apps/frontend/src/features/tasks/details.tsx)、[审计中心](../../apps/frontend/src/features/audit/index.tsx) |
| 新建与编辑页 | 标题与必要说明 → 已关联的字段标签 → 字段、错误与提交区。轻量事务可以用 Dialog，长表单可用独立页面。保留提交状态、服务端错误和焦点恢复 | [角色编辑](../../apps/frontend/src/features/roles/role-dialog.tsx)、[用户管理](../../apps/frontend/src/features/accounts/users-page.tsx) |
| 配置管理页 | 标题与权限 → 按用途分区 → 当前值与有效值 → 保存及结果反馈。采用现有未保存提醒、并发冲突和恢复路径 | [系统设置](../../apps/frontend/src/features/configuration/index.tsx) |
| 概览页 | 标题与简介 → 高优先级入口 → 摘要、健康或最近结果。说明刷新及异常状态，低权限时按页面既有规则隐藏数据 | [工作台](../../apps/frontend/src/features/workbench/overview.tsx)、[系统健康面板](../../apps/frontend/src/features/system/index.tsx) |

## 管理页中的关联视图

需要在同一管理领域切换功能时，在主内容区使用页内 Tab，链接到已有路由或查询参数及片段。保留每个视图自己的标题、过滤与权限守卫。当前项由 URL 决定，移动端仍须能用键盘到达每个可访问入口。全局工作台偏好不保存页面标签列表。 [导航规范](../standards/15-NAVIGATION-AND-PROJECT-CONTEXT.md#平台分组与页面内-tab)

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

应用框架、权限导航、主题与 Command Dock 从 App 继承。页内 Tab 维护可分享的 URL 状态和正确的焦点路径。业务组件使用共享语义 Token，ORBIT 场景色用于区分区域，健康、警告和失败使用语义色加文字。点阵、局部光感和轨道保留给品牌与预览区域。动态视觉遵守减少动态效果偏好。

优先在前端资产中查组件、交互模式与深链接。登记新的可复用资产时记录负责人模块、稳定 ID、源码、支持状态和验证。演示数据标注来源并隔离写入。验收时比较同一视口的深浅主题，检查中英文、窄屏、键盘焦点、权限和空白或异常状态。视觉基线由人工确认后更新。
