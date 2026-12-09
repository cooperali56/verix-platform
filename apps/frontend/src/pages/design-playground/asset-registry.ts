export type AssetMaturity = 'Accepted' | 'Proposed' | 'Deprecated'

export type DesignAsset = {
  name: string
  kind: string
  path: string
  maturity: AssetMaturity
}

export const designAssets: DesignAsset[] = [
  {
    name: 'ThemeProvider',
    kind: 'foundation',
    path: 'apps/frontend/src/design-system/theme.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'ThemeToggle',
    kind: 'foundation',
    path: 'apps/frontend/src/design-system/theme-toggle.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'BrandMark',
    kind: 'foundation',
    path: 'apps/frontend/src/design-system/components/brand-mark.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'CommandPalette',
    kind: 'control',
    path: 'apps/frontend/src/design-system/components/command-palette.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'Button',
    kind: 'control',
    path: 'apps/frontend/src/design-system/components/button.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'Input',
    kind: 'control',
    path: 'apps/frontend/src/design-system/components/input.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'PasswordInput',
    kind: 'control',
    path: 'apps/frontend/src/design-system/components/password-input.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'Label',
    kind: 'control',
    path: 'apps/frontend/src/design-system/components/label.tsx',
    maturity: 'Proposed',
  },
  {
    name: 'FormField',
    kind: 'control',
    path: 'apps/frontend/src/design-system/components/form-field.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'Checkbox',
    kind: 'control',
    path: 'apps/frontend/src/design-system/components/checkbox.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'Link',
    kind: 'control',
    path: 'apps/frontend/src/design-system/components/link.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'Icon',
    kind: 'foundation',
    path: 'apps/frontend/src/design-system/components/icon.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'Spinner',
    kind: 'feedback',
    path: 'apps/frontend/src/design-system/components/spinner.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'Alert',
    kind: 'feedback',
    path: 'apps/frontend/src/design-system/components/alert.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'StatusBadge',
    kind: 'feedback',
    path: 'apps/frontend/src/design-system/components/status-badge.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'Toast',
    kind: 'feedback',
    path: 'apps/frontend/src/design-system/components/toast.tsx',
    maturity: 'Proposed',
  },
  {
    name: 'Skeleton',
    kind: 'feedback',
    path: 'apps/frontend/src/design-system/components/skeleton.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'EmptyState',
    kind: 'feedback',
    path: 'apps/frontend/src/design-system/components/empty-state.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'ErrorState',
    kind: 'feedback',
    path: 'apps/frontend/src/design-system/components/error-state.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'PageHeader',
    kind: 'layout',
    path: 'apps/frontend/src/design-system/components/page-header.tsx',
    maturity: 'Proposed',
  },
  {
    name: 'PageSection',
    kind: 'layout',
    path: 'apps/frontend/src/design-system/components/page-section.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'Surface',
    kind: 'layout',
    path: 'apps/frontend/src/design-system/components/surface.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'Metric',
    kind: 'data',
    path: 'apps/frontend/src/design-system/components/metric.tsx',
    maturity: 'Proposed',
  },
  {
    name: 'WorkspaceHero',
    kind: 'layout',
    path: 'apps/frontend/src/design-system/components/workspace-hero.tsx',
    maturity: 'Proposed',
  },
  {
    name: 'Timeline',
    kind: 'data',
    path: 'apps/frontend/src/design-system/components/timeline.tsx',
    maturity: 'Proposed',
  },
  {
    name: 'DataTable',
    kind: 'data',
    path: 'apps/frontend/src/design-system/components/data-table.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'DataToolbar',
    kind: 'data',
    path: 'apps/frontend/src/design-system/components/data-table.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'SearchInput',
    kind: 'data',
    path: 'apps/frontend/src/design-system/components/search-input.tsx',
    maturity: 'Proposed',
  },
  {
    name: 'FilterGroup',
    kind: 'data',
    path: 'apps/frontend/src/design-system/components/data-table.tsx',
    maturity: 'Proposed',
  },
  {
    name: 'Pagination',
    kind: 'data',
    path: 'apps/frontend/src/design-system/components/data-table.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'RowActionMenu',
    kind: 'control',
    path: 'apps/frontend/src/design-system/components/row-action-menu.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'MetricCard',
    kind: 'data',
    path: 'apps/frontend/src/design-system/components/metric-card.tsx',
    maturity: 'Proposed',
  },
  {
    name: 'Drawer',
    kind: 'layout',
    path: 'apps/frontend/src/design-system/components/drawer.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'ConfirmDialog',
    kind: 'feedback',
    path: 'apps/frontend/src/design-system/components/confirm-dialog.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'ManagementPage',
    kind: 'layout',
    path: 'apps/frontend/src/design-system/components/management-page.tsx',
    maturity: 'Proposed',
  },
  {
    name: 'MetricOverview',
    kind: 'data',
    path: 'apps/frontend/src/design-system/components/metric-overview.tsx',
    maturity: 'Proposed',
  },
  {
    name: 'SegmentedFilter',
    kind: 'data',
    path: 'apps/frontend/src/design-system/components/segmented-filter.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'RoleBadgeList',
    kind: 'data',
    path: 'apps/frontend/src/design-system/components/role-badge-list.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'Avatar',
    kind: 'control',
    path: 'apps/frontend/src/design-system/components/avatar.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'Tooltip',
    kind: 'feedback',
    path: 'apps/frontend/src/design-system/components/tooltip.tsx',
    maturity: 'Accepted',
  },
  {
    name: 'StatusPage',
    kind: 'feedback',
    path: 'apps/frontend/src/design-system/components/status-page.tsx',
    maturity: 'Accepted',
  },
]
