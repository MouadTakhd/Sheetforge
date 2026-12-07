import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Sun, Moon, ArrowRight } from 'lucide-react'
import { Button } from '@sheetforge/ui/components/button'
import { CellRef } from '@sheetforge/ui/components/cell-ref'
import { useTheme } from '@sheetforge/ui/components/theme-provider'
import { SignInForm } from '@/components/auth/SignIn'
import { SignUpForm } from '@/components/auth/SignUp'

export const Route = createFileRoute('/auth/_app')({
  // Already signed in? Skip the auth screen.
  beforeLoad: () => {
    if (localStorage.getItem('sheetforge_jwt_token')) {
      throw redirect({ to: '/home' })
    }
  },
  component: AuthPage,
})

const SAMPLE = [
  ['order_id', 'city', 'qty'],
  ['A-1042', 'Casablanca', '1284'],
  ['A-1043', 'Rabat', '962'],
  ['A-1044', 'Tangier', '431'],
] as const

const sheetTab =
  'relative -mb-px flex h-9 flex-1 items-center justify-center border-x border-t border-transparent text-sm font-medium text-muted-foreground hover:text-foreground aria-selected:border-border aria-selected:bg-background aria-selected:text-foreground aria-selected:before:absolute aria-selected:before:inset-x-0 aria-selected:before:-top-px aria-selected:before:h-0.5 aria-selected:before:bg-primary'

export function AuthPage() {
  if (typeof document !== 'undefined') {
    document.title = 'Sign in | SheetForge'
  }

  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const { resolvedTheme, setTheme } = useTheme()
  const navigate = useNavigate()

  const handleSignUpSuccess = () => {
    void navigate({ to: '/home' })
  }

  return (
    <div className="flex min-h-svh w-full bg-background text-foreground">
      {/* Form column */}
      <main className="flex w-full flex-col px-6 py-6 sm:px-10 md:w-1/2 xl:w-2/5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2.5">
            <span className="grid size-7 grid-cols-2 grid-rows-2 overflow-hidden rounded-md border-2 border-primary" aria-hidden="true">
              <span className="bg-primary" />
              <span />
              <span />
              <span className="bg-primary/40" />
            </span>
            <span className="text-[15px] font-bold tracking-tight">SheetForge</span>
          </span>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="text-muted-foreground"
          >
            {resolvedTheme === 'dark' ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
          </Button>
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 py-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2" aria-hidden="true">
              <CellRef>A1</CellRef>
              <span className="font-mono text-sm font-semibold text-muted-foreground italic">fx</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight">
              {mode === 'signin' ? 'Sign in to SheetForge' : 'Create your account'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {mode === 'signin'
                ? 'Pick up your conversions where you left them.'
                : 'Free for spreadsheets. No card needed.'}
            </p>
          </div>

          <div>
            {/* Sign in / Sign up as sheet tabs */}
            <div role="tablist" aria-label="Account" className="flex border-b bg-header px-1 pt-1">
              <button type="button" role="tab" aria-selected={mode === 'signin'} onClick={() => setMode('signin')} className={sheetTab}>
                Sign in
              </button>
              <button type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => setMode('signup')} className={sheetTab}>
                Sign up
              </button>
            </div>
            <div role="tabpanel" className="pt-6">
              {mode === 'signin' ? <SignInForm /> : <SignUpForm onSignUpSuccess={handleSignUpSuccess} />}
            </div>
          </div>

          <p className="text-sm text-muted-foreground">
            {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
            <button
              type="button"
              onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
              className="rounded-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              {mode === 'signin' ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        </div>
      </main>

      {/* Product panel: a sheet turning into data */}
      <aside className="hidden flex-1 flex-col justify-center gap-10 border-l bg-header sheet-grid px-12 py-10 md:flex lg:px-16">
        <div className="max-w-md space-y-3">
          <p className="font-mono text-xs font-semibold text-primary">=CONVERT(sheet, "json")</p>
          <h2 className="text-4xl font-bold tracking-tight text-balance">Spreadsheets in. Clean data out.</h2>
          <p className="text-sm text-muted-foreground">
            Upload a file, pick the sheet and the output, download the result. Every job stays in your history.
          </p>
        </div>

        <div className="flex max-w-lg flex-col gap-4 lg:flex-row lg:items-center" aria-hidden="true">
          <table className="border-collapse overflow-hidden rounded-md border bg-card text-xs">
            <thead>
              <tr className="bg-header font-mono text-[11px] text-header-foreground">
                <th className="w-8 border-r border-b border-grid" />
                {['A', 'B', 'C'].map((c) => (
                  <th key={c} className="border-r border-b border-grid px-3 py-1 font-medium last:border-r-0">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SAMPLE.map((row, r) => (
                <tr key={r}>
                  <th className="border-r border-b border-grid bg-header px-2 font-mono text-[11px] font-medium text-header-foreground">{r + 1}</th>
                  {row.map((v, c) => (
                    <td
                      key={c}
                      className={`border-r border-b border-grid px-3 py-1.5 last:border-r-0 ${r === 0 ? 'font-semibold' : ''} ${c === 2 && r > 0 ? 'text-right font-mono tabular-nums' : ''} ${r === 1 && c === 0 ? 'outline-2 -outline-offset-2 outline-primary' : ''}`}
                    >
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <ArrowRight className="size-5 shrink-0 rotate-90 self-center text-primary lg:rotate-0" />
          <pre className="rounded-md border bg-card px-3 py-2 font-mono text-xs leading-relaxed">
{`[{ "order_id": "A-1042",
   "city": "Casablanca",
   "qty": 1284 }, …]`}
          </pre>
        </div>
      </aside>
    </div>
  )
}
