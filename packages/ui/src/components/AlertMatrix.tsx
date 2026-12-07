// src/components/ui/AlertMatrix.tsx
import { 
  CheckCircle2, 
  AlertTriangle, 
  Loader2, 
  Info, 
  X 
} from 'lucide-react'

export interface AlertMessage {
  type: 'success' | 'error' | 'pending' | 'info'
  text: string
}

interface AlertMatrixProps {
  message: AlertMessage | null
  onClose?: () => void
}

export function AlertMatrix({ message, onClose }: AlertMatrixProps) {
  if (!message) return null

  // Status colours come from the design system tokens (conditional-formatting palette).
  const configs = {
    success: {
      styles: 'border-success/30 bg-success/10 text-foreground',
      icon: <CheckCircle2 className="size-4 text-success shrink-0" aria-hidden="true" />,
    },
    error: {
      styles: 'border-destructive/30 bg-destructive/10 text-foreground',
      icon: <AlertTriangle className="size-4 text-destructive shrink-0" aria-hidden="true" />,
    },
    pending: {
      styles: 'border-warning/30 bg-warning/10 text-foreground',
      icon: <Loader2 className="size-4 text-warning animate-spin shrink-0" aria-hidden="true" />,
    },
    info: {
      styles: 'border-primary/25 bg-accent text-accent-foreground',
      icon: <Info className="size-4 text-primary shrink-0" aria-hidden="true" />,
    },
  }

  const active = configs[message.type]

  return (
    <div
      role={message.type === 'error' ? 'alert' : 'status'}
      className={`flex w-full items-start justify-between gap-3 rounded-lg border p-3 text-sm animate-in slide-in-from-top-2 duration-200 ${active.styles}`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        {active.icon}
        <p className="leading-5">{message.text}</p>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss"
          className="shrink-0 rounded-sm p-0.5 text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
