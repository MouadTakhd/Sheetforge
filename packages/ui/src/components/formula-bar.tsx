import * as React from "react"
import { cn } from "../lib/utils"
import { CellRef } from "./cell-ref"

interface FormulaBarProps extends Omit<React.ComponentProps<"header">, "title"> {
  /** Name-box text, like a cell reference: "A1", "JOBS", "ACCT". */
  cell: string
  title: React.ReactNode
  description?: React.ReactNode
  /** Right-aligned actions. Put at most one primary button here. */
  actions?: React.ReactNode
}

/**
 * Page header styled as a spreadsheet formula bar:
 * [name box] fx  Title            [actions]
 *               description
 */
function FormulaBar({ cell, title, description, actions, className, ...props }: FormulaBarProps) {
  return (
    <header
      data-slot="formula-bar"
      className={cn("flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between", className)}
      {...props}
    >
      <div className="flex min-w-0 items-start gap-3">
        <div className="mt-1.5 flex shrink-0 items-center gap-2" aria-hidden="true">
          <CellRef>{cell}</CellRef>
          <span className="font-mono text-sm font-semibold text-muted-foreground italic">fx</span>
        </div>
        <div className="min-w-0 space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-balance">{title}</h1>
          {description ? <p className="max-w-2xl text-sm text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}

export { FormulaBar, type FormulaBarProps }
