import type { ReactNode } from 'react'

export interface ColumnDef {
  key: string
  header: string
  width?: string
}

export interface DataTableProps<T> {
  columns: ColumnDef[]
  rows: T[]
  renderCell: (row: T, key: string) => ReactNode
  getRowKey: (row: T) => string
  getRowClassName?: (row: T) => string | undefined
  empty: ReactNode
}

export function DataTable<T>({ columns, rows, renderCell, getRowKey, getRowClassName, empty }: DataTableProps<T>) {
  if (rows.length === 0) {
    return <div className="data-table-empty">{empty}</div>
  }

  return (
    <table className="data-table">
      <thead>
        <tr>
          {columns.map((col) => (
            <th
              key={col.key}
              className="th"
              style={col.width ? { width: col.width } : undefined}
            >
              {col.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={getRowKey(row)} className={getRowClassName ? getRowClassName(row) : undefined}>
            {columns.map((col) => (
              <td key={col.key} className="td">
                {renderCell(row, col.key)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
