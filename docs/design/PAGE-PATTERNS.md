# VERIX 页面模式指南

开发前选择最相近的模式，沿用既有工作台布局、导航与 Token。将权限、远端请求和业务决策留在所属 feature。以下结构可直接组合使用。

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
