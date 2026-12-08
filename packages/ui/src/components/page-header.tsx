import * as React from "react"
import { cn } from "../lib/utils"

interface PageHeaderProps extends Omit<React.ComponentProps<"header">, "title"> {
  title: React.ReactNode
  description?: React.ReactNode
  /** Right-aligned actions. At most one primary (filled) button. */
  actions?: React.ReactNode
}

/** Page title (the page's single h1), a one-line description and the main action. */
function PageHeader({ title, description, actions, className, ...props }: PageHeaderProps) {
  return (
    <header
      data-slot="page-header"
      className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}
      {...props}
    >
      <div className="min-w-0 space-y-1.5">
        <h1 className="text-3xl font-extrabold tracking-tight text-balance">{title}</h1>
        {description ? <p className="max-w-2xl text-base text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}

export { PageHeader, type PageHeaderProps }
