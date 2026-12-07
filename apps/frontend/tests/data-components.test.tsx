import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import {
  Avatar,
  ConfirmDialog,
  DataTable,
  Drawer,
  FilterGroup,
  ManagementPage,
  MetricCard,
  MetricOverview,
  RoleBadgeList,
  SegmentedFilter,
  Pagination,
  RowActionMenu,
  SearchInput,
  DataToolbar,
  type DataColumn,
} from '@/design-system'

type Row = { id: string; name: string; enabled: boolean }

const columns: DataColumn<Row>[] = [
  { id: 'name', header: '名称', cell: (row) => row.name },
  {
    id: 'status',
    header: '状态',
    cell: (row) => (row.enabled ? '启用' : '停用'),
  },
]

describe('data components', () => {
  it('renders data rows, empty and loading states', () => {
    const { rerender } = render(
      <DataTable
        columns={columns}
        rows={[{ id: '1', name: 'operator', enabled: true }]}
        rowKey={(row) => row.id}
        caption="用户列表"
      />,
    )
    expect(screen.getByText('operator')).not.toBeNull()
    expect(screen.getByRole('table', { name: '用户列表' })).not.toBeNull()

    rerender(
      <DataTable
        columns={columns}
        rows={[]}
        rowKey={(row) => row.id}
        caption="用户列表"
        emptyTitle="没有用户"
      />,
    )
    expect(screen.getByText('没有用户')).not.toBeNull()

    rerender(
      <DataTable
        columns={columns}
        rows={[]}
        rowKey={(row) => row.id}
        caption="用户列表"
        loading
      />,
    )
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull()
  })

  it('submits and clears search input', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    function Harness() {
      const [value, setValue] = ['', vi.fn()]
      return (
        <SearchInput
          label="搜索用户"
          value={value}
          onChange={setValue}
          onSubmit={onSubmit}
        />
      )
    }
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: '搜索' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('renders toolbar and filter groups', () => {
    render(
      <DataToolbar actions={<button type="button">刷新</button>}>
        <FilterGroup label="状态">
          <button type="button">全部</button>
        </FilterGroup>
      </DataToolbar>,
    )
    expect(screen.getByRole('group', { name: '状态' })).not.toBeNull()
    expect(screen.getByRole('button', { name: '刷新' })).not.toBeNull()
  })

  it('moves between pages', async () => {
    const onPageChange = vi.fn()
    const user = userEvent.setup()
    render(
      <Pagination
        page={1}
        pageSize={20}
        total={45}
        onPageChange={onPageChange}
      />,
    )
    expect(screen.getByText('1–20 / 共 45 条')).not.toBeNull()
    await user.click(screen.getByRole('button', { name: '下一页' }))
    expect(onPageChange).toHaveBeenCalledWith(2)
  })

  it('opens a drawer and closes with Escape', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(
      <Drawer open onClose={onClose} title="用户详情">
        <p>抽屉内容</p>
      </Drawer>,
    )
    expect(screen.getByRole('dialog', { name: '用户详情' })).not.toBeNull()
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('confirms a risky action through the dialog', async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup()
    render(
      <ConfirmDialog
        open
        title="停用账号"
        description="确认停用？"
        onConfirm={onConfirm}
        onClose={() => undefined}
      />,
    )
    expect(screen.getByRole('alertdialog', { name: '停用账号' })).not.toBeNull()
    await user.click(screen.getByRole('button', { name: '确认' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('opens a row action menu and selects an action', async () => {
    const onSelect = vi.fn()
    const user = userEvent.setup()
    render(
      <RowActionMenu
        actions={[{ id: 'detail', label: '查看详情', onSelect }]}
      />,
    )
    await user.click(screen.getByRole('button', { name: '更多操作' }))
    await user.click(screen.getByRole('menuitem', { name: '查看详情' }))
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('renders management layout primitives, segmented filter and role overflow', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(
      <ManagementPage
        title="用户管理"
        metrics={
          <MetricOverview>
            <MetricCard label="用户总数" value={12} />
          </MetricOverview>
        }
      >
        <SegmentedFilter
          label="状态"
          value="all"
          onChange={onChange}
          options={[
            { value: 'all', label: '全部' },
            { value: 'enabled', label: '启用' },
          ]}
        />
        <RoleBadgeList
          roles={[
            { id: '1', name: 'system-viewer' },
            { id: '2', name: 'role-admin' },
            { id: '3', name: 'auditor' },
          ]}
        />
        <p>列表内容</p>
      </ManagementPage>,
    )
    expect(screen.getByRole('heading', { name: '用户管理' })).not.toBeNull()
    expect(screen.getByText('用户总数')).not.toBeNull()
    expect(screen.getByText('+1')).not.toBeNull()
    await user.click(screen.getByRole('button', { name: '启用' }))
    expect(onChange).toHaveBeenCalledWith('enabled')
  })

  it('renders semantic metric card variants with distinct data hooks', () => {
    render(
      <div>
        <MetricCard variant="primary" label="Action" value={128} />
        <MetricCard variant="information" label="Information" value={5} />
        <MetricCard variant="success" label="Success" value={96} />
        <MetricCard variant="warning" label="Warning" value={7} />
        <MetricCard variant="danger" label="Danger" value={3} />
        <MetricCard variant="intelligence" label="Intelligence" value={12} />
      </div>,
    )
    for (const variant of [
      'primary',
      'information',
      'success',
      'warning',
      'danger',
      'intelligence',
    ]) {
      const card = document.querySelector(`[data-metric-variant="${variant}"]`)
      expect(card).not.toBeNull()
    }
  })

  it('renders a unified letter avatar', () => {
    render(<Avatar name="Operator" />)
    expect(screen.getByText('O')).not.toBeNull()
  })

  it('renders a metric card and its loading state', () => {
    const { rerender } = render(
      <MetricCard label="用户数" value={12} hint="当前筛选" />,
    )
    expect(screen.getByText('用户数')).not.toBeNull()
    expect(screen.getByText('12')).not.toBeNull()
    rerender(<MetricCard label="用户数" value={0} loading />)
    expect(screen.getByText('用户数')).not.toBeNull()
  })
})
