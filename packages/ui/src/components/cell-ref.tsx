import * as React from "react"
import { cn } from "../lib/utils"

/** A spreadsheet cell reference ("A1", "B12"), used as a label or name box. */
function CellRef({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="cell-ref"
      className={cn(
        "inline-flex h-6 min-w-8 items-center justify-center rounded-sm border bg-header px-1.5 font-mono text-[11px] font-semibold text-header-foreground tabular-nums",
        className
      )}
      {...props}
    />
  )
}

/** Column letter for a 0-based index: 0 → A, 25 → Z, 26 → AA. */
function columnLetter(index: number): string {
  let n = index + 1
  let out = ""
  while (n > 0) {
    const r = (n - 1) % 26
    out = String.fromCharCode(65 + r) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

export { CellRef, columnLetter }
