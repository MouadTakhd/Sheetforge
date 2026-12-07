import * as React from "react"
import { cn } from "../lib/utils"

type Tone = "success" | "warning" | "destructive" | "neutral"

const TONE: Record<Tone, string> = {
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
  neutral: "text-muted-foreground",
}

/** Status as conditional formatting: a coloured dot plus a text label (never colour alone). */
function StatusDot({
  tone = "neutral",
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span
      data-slot="status-dot"
      className={cn("inline-flex items-center gap-1.5 text-xs font-medium", TONE[tone], className)}
      {...props}
    >
      <span className="size-2 rounded-full bg-current" aria-hidden="true" />
      <span className="text-foreground">{children}</span>
    </span>
  )
}

export { StatusDot, type Tone as StatusTone }
