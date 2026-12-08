import type { ReactNode } from 'react'

import { EmptyState } from './empty-state'
import { Skeleton } from './skeleton'
import styles from './data-table.module.css'

export type DataColumn<T> = {
  id: string
  header: ReactNode
  cell: (row: T) => ReactNode
  width?: string
  align?: 'left' | 'center' | 'right'
  className?: string
}

export type DataTableProps<T> = {
  columns: DataColumn<T>[]
  rows: T[]
  rowKey: (row: T) => string
  caption: string
  loading?: boolean
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: ReactNode
  selectedKey?: string
  onRowSelect?: (row: T) => void
  className?: string
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  caption,
  loading = false,
  emptyTitle = '暂无数据',
  emptyDescription,
  emptyAction,
  selectedKey,
  onRowSelect,
  className,
}: DataTableProps<T>) {
  return (
    <div
      className={[styles.wrap, className].filter(Boolean).join(' ')}
      aria-busy={loading || undefined}
    >
      <table className={styles.table}>
        <caption className={styles.caption}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                style={{ width: column.width }}
                data-align={column.align}
                className={column.className}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            Array.from({ length: 4 }, (_, rowIndex) => (
              <tr key={`skeleton-${rowIndex}`} className={styles.skeletonRow}>
                {columns.map((column) => (
                  <td key={column.id} data-align={column.align}>
                    <Skeleton
                      height={16}
                      width={column.id === 'actions' ? 32 : '80%'}
                    />
                  </td>
                ))}
              </tr>
            ))
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className={styles.emptyCell}>
                <EmptyState
                  size="compact"
                  title={emptyTitle}
                  description={emptyDescription}
                  action={emptyAction}
                />
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const key = rowKey(row)
              const selected = selectedKey === key
              return (
                <tr
                  key={key}
                  data-selected={selected || undefined}
                  aria-current={selected ? 'true' : undefined}
                  tabIndex={onRowSelect ? 0 : undefined}
                  onClick={onRowSelect ? () => onRowSelect(row) : undefined}
                  onKeyDown={
                    onRowSelect
                      ? (event) => {
                          if (event.key !== 'Enter' && event.key !== ' ') return
                          event.preventDefault()
                          onRowSelect(row)
                        }
                      : undefined
                  }
                  className={onRowSelect ? styles.selectableRow : undefined}
                >
                  {columns.map((column) => (
                    <td
                      key={column.id}
                      data-align={column.align}
                      className={column.className}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              )
            })
          )}
        </tbody>
      </table>
    </div>
  )
}

export type DataToolbarProps = {
  children?: ReactNode
  actions?: ReactNode
  className?: string
}

export function DataToolbar({
  children,
  actions,
  className,
}: DataToolbarProps) {
  return (
    <div className={[styles.toolbar, className].filter(Boolean).join(' ')}>
      <div className={styles.toolbarFilters}>{children}</div>
      {actions ? <div className={styles.toolbarActions}>{actions}</div> : null}
    </div>
  )
}

export type FilterGroupProps = {
  label: string
  children: ReactNode
  className?: string
}

export function FilterGroup({ label, children, className }: FilterGroupProps) {
  return (
    <div
      className={[styles.filterGroup, className].filter(Boolean).join(' ')}
      role="group"
      aria-label={label}
    >
      <span className={styles.filterLabel}>{label}</span>
      <div className={styles.filterOptions}>{children}</div>
    </div>
  )
}

export type PaginationProps = {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onPageSizeChange?: (pageSize: number) => void
  pageSizeOptions?: number[]
  className?: string
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  className,
}: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const current = Math.min(Math.max(1, page), pages)
  const start = total === 0 ? 0 : (current - 1) * pageSize + 1
  const end = Math.min(current * pageSize, total)

  return (
    <div className={[styles.pagination, className].filter(Boolean).join(' ')}>
      <span className={styles.range}>
        {start}–{end} / 共 {total} 条
      </span>
      {onPageSizeChange ? (
        <label className={styles.pageSize}>
          <span>每页</span>
          <select
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <div className={styles.pageButtons}>
        <button
          type="button"
          onClick={() => onPageChange(current - 1)}
          disabled={current <= 1}
          aria-label="上一页"
        >
          上一页
        </button>
        <span aria-current="page">
          {current} / {pages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(current + 1)}
          disabled={current >= pages}
          aria-label="下一页"
        >
          下一页
        </button>
      </div>
    </div>
  )
}
