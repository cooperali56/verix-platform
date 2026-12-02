import type { ReactNode } from 'react'

type Column<Row> = {
  key: string
  label: string
  render: (row: Row) => ReactNode
}

export function DataTable<Row>({
  label,
  rows,
  columns,
  rowKey,
  empty,
}: {
  label: string
  rows: Row[]
  columns: Column<Row>[]
  rowKey: (row: Row) => string
  empty: string
}) {
  return (
    <div className="data-table rounded-lg border bg-card">
      <div
        className="relative overflow-x-auto"
        role="region"
        aria-label={label}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The table can scroll horizontally.
        tabIndex={0}
      >
        <table className="w-full text-left text-sm">
          <thead className="bg-muted">
            <tr>
              {columns.map((column) => (
                <th key={column.key} scope="col">
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((column) => (
                  <td key={column.key}>{column.render(row)}</td>
                ))}
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={columns.length} className="text-muted-foreground">
                  {empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
