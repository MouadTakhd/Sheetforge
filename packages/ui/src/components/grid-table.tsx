import * as React from "react"
import { cn } from "../lib/utils"
import { columnLetter } from "./cell-ref"

export interface GridColumn<T> {
  key: string
  header: React.ReactNode
  cell: (row: T) => React.ReactNode
  /** Right-align numbers. */
  numeric?: boolean
  className?: string
}

interface GridTableProps<T> {
  columns: GridColumn<T>[]
  rows: T[]
  rowKey: (row: T) => string
  onRowClick?: (row: T) => void
  /** Accessible name of the row action, e.g. (row) => `Open job ${row.id}`. */
  rowLabel?: (row: T) => string
  caption?: string
  className?: string
}

/**
 * A table that looks like a sheet: lettered column headers (A, B, C…),
 * numbered rows, hairline grid lines and a cobalt selected-row edge.
 */
function GridTable<T>({ columns, rows, rowKey, onRowClick, rowLabel, caption, className }: GridTableProps<T>) {
  return (
    <div data-slot="grid-table" className={cn("overflow-x-auto rounded-lg border bg-card", className)}>
      <table className="w-full border-collapse text-sm">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr className="bg-header" aria-hidden="true">
            <th className="w-10 border-r border-b border-grid" />
            {columns.map((c, i) => (
              <th
                key={c.key}
                className="border-r border-b border-grid px-3 py-1 text-center font-mono text-[11px] font-medium text-header-foreground last:border-r-0"
              >
                {columnLetter(i)}
              </th>
            ))}
          </tr>
          <tr>
            <th scope="col" className="w-10 border-r border-b border-grid bg-header">
              <span className="sr-only">Row</span>
            </th>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cn(
                  "border-r border-b border-grid px-3 py-2 text-left text-xs font-semibold text-muted-foreground last:border-r-0",
                  c.numeric && "text-right"
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr
              key={rowKey(row)}
              className={cn(
                "group",
                onRowClick &&
                  "cursor-pointer hover:bg-selection focus-within:bg-selection"
              )}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
              <th
                scope="row"
                className="relative w-10 border-r border-b border-grid bg-header text-center font-mono text-[11px] font-medium text-header-foreground group-last:border-b-0"
              >
                {onRowClick ? (
                  <button
                    type="button"
                    className="absolute inset-0 flex items-center justify-center focus-visible:outline-none"
                    aria-label={rowLabel ? rowLabel(row) : `Open row ${r + 1}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      onRowClick(row)
                    }}
                  >
                    {r + 1}
                  </button>
                ) : (
                  r + 1
                )}
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-0.5 bg-primary opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                />
              </th>
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cn(
                    "border-r border-b border-grid px-3 py-2.5 align-middle last:border-r-0 group-last:border-b-0",
                    c.numeric && "text-right font-mono tabular-nums",
                    c.className
                  )}
                >
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export { GridTable }
