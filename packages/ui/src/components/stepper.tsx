import * as React from "react"
import { Check } from "lucide-react"
import { cn } from "../lib/utils"

interface StepperProps extends React.ComponentProps<"ol"> {
  steps: string[]
  /** 0-based index of the current step. */
  current: number
}

/** "Step 2 of 3" progress for short linear flows (upload → choose → download). */
function Stepper({ steps, current, className, ...props }: StepperProps) {
  return (
    <ol
      data-slot="stepper"
      aria-label={`Step ${current + 1} of ${steps.length}`}
      className={cn("flex items-center gap-2 text-sm", className)}
      {...props}
    >
      {steps.map((label, i) => {
        const state = i < current ? "done" : i === current ? "current" : "todo"
        return (
          <li key={label} className="flex items-center gap-2" aria-current={state === "current" ? "step" : undefined}>
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums",
                state === "done" && "border-primary bg-primary text-primary-foreground",
                state === "current" && "border-primary text-primary",
                state === "todo" && "text-muted-foreground"
              )}
            >
              {state === "done" ? <Check className="size-3.5" aria-hidden="true" /> : i + 1}
            </span>
            <span className={cn("font-medium", state === "todo" ? "text-muted-foreground" : "text-foreground")}>
              {label}
              {state === "done" ? <span className="sr-only"> (done)</span> : null}
            </span>
            {i < steps.length - 1 ? <span aria-hidden="true" className="mx-1 h-px w-6 bg-border sm:w-10" /> : null}
          </li>
        )
      })}
    </ol>
  )
}

export { Stepper }
