import * as React from "react"
import { cn } from "../lib/utils"

/** SheetForge mark: a green tile with a sheet that turns into braces (data). */
function Logo({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="logo"
      aria-hidden="true"
      className={cn("flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground", className)}
      {...props}
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 5h9M4 10h9M4 15h6" />
        <path d="M17 8c-1.5 0-2 .7-2 2v1c0 .8-.4 1.2-1 1.5.6.3 1 .7 1 1.5v1c0 1.3.5 2 2 2" />
      </svg>
    </span>
  )
}

export { Logo }
