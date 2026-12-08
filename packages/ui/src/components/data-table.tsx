import * as React from "react"
import { cn } from "../lib/utils"

export interface DataColumn<T> {
  key: string
  header: React.ReactNode
  cell: (row: T) => React.ReactNode
  /** Right-align and use tabular numbers. */
  numeric?: boolean
  className?: string
}

interface DataTableProps<T> {
  columns: DataColumn<T>[]
  rows: T[]
  rowKey: (row: T) => string
  /** Makes rows open something. The first cell becomes a real button for keyboard users. */
  onRowClick?: (row: T) => void
  /** Accessible name of the row action, e.g. (row) => `Open job ${row.id}`. */
  rowLabel?: (row: T) => string
  caption?: string
  className?: string
}

/** Plain, readable data table: quiet header, row dividers, hover highlight. */
function DataTable<T>({ columns, rows, rowKey, onRowClick, rowLabel, caption, className }: DataTableProps<T>) {
  return (
    <div data-slot="data-table" className={cn("overflow-x-auto rounded-xl border bg-card", className)}>
      <table className="w-full border-collapse text-sm">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr className="border-b bg-header">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cn(
                  "px-4 py-2.5 text-left text-xs font-medium text-header-foreground",
                  c.numeric && "text-right",
                  c.className
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className={cn(
                "border-b border-grid last:border-b-0",
                onRowClick && "cursor-pointer transition-colors hover:bg-selection focus-within:bg-selection"
              )}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
              {columns.map((c, i) => (
                <td
                  key={c.key}
                  className={cn("px-4 py-3 align-middle", c.numeric && "text-right tabular-nums", c.className)}
                >
                  {i === 0 && onRowClick ? (
                    <button
                      type="button"
                      className="rounded-sm text-left focus-visible:outline-none"
                      aria-label={rowLabel ? rowLabel(row) : undefined}
                      onClick={(e) => {
                        e.stopPropagation()
                        onRowClick(row)
                      }}
                    >
                      {c.cell(row)}
                    </button>
                  ) : (
                    c.cell(row)
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export { DataTable }
