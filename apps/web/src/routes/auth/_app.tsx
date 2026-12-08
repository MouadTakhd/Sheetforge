import { createFileRoute, Link, useNavigate, useRouter } from '@tanstack/react-router'
import { redirectIfSignedIn } from '@/lib/auth-guard'
import { SITE_URL } from '@/lib/site'
import { useState } from 'react'
import { Sun, Moon, ArrowRight } from 'lucide-react'
import { Button } from '@sheetforge/ui/components/button'
import { Logo } from '@sheetforge/ui/components/logo'
import { useTheme } from '@sheetforge/ui/components/theme-provider'
import { SignInForm } from '@/components/auth/SignIn'
import { SignUpForm } from '@/components/auth/SignUp'

export const Route = createFileRoute('/auth/_app')({
  // Already signed in? Skip the auth screen.
  beforeLoad: redirectIfSignedIn,
  head: () => ({
    meta: [
      { title: 'Sign in or create an account | SheetForge' },
      { name: 'description', content: 'Sign in to SheetForge to convert Excel and CSV files to JSON, SQL, XML or CSV.' },
    ],
    links: [{ rel: 'canonical', href: `${SITE_URL}/auth` }],
  }),
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
    redirect: typeof search.redirect === 'string' && search.redirect.startsWith('/') && !search.redirect.startsWith('//') ? search.redirect : undefined,
  }),
  component: AuthPage,
})

const SAMPLE = [
  ['order_id', 'city', 'qty'],
  ['A-1042', 'Casablanca', '1284'],
  ['A-1043', 'Rabat', '962'],
  ['A-1044', 'Tangier', '431'],
] as const

const segment =
  'flex h-9 flex-1 items-center justify-center rounded-lg text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground aria-selected:bg-card aria-selected:text-foreground aria-selected:shadow-sm'

export function AuthPage() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const { resolvedTheme, setTheme } = useTheme()
  const navigate = useNavigate()

  const { redirect: back } = Route.useSearch()
  const router = useRouter()
  const handleSignUpSuccess = () => {
    if (back) router.history.push(back)
    else void navigate({ to: '/home' })
  }

  return (
    <div className="flex min-h-svh w-full bg-background text-foreground">
      {/* Form column */}
      <main className="flex w-full flex-col px-6 py-6 sm:px-10 md:w-1/2 xl:w-2/5">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 rounded-lg">
            <Logo />
            <span className="text-base font-extrabold tracking-tight">SheetForge</span>
          </Link>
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
            <h1 className="text-3xl font-extrabold tracking-tight">
              {mode === 'signin' ? 'Sign in to SheetForge' : 'Create your account'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {mode === 'signin'
                ? 'Pick up your conversions where you left them.'
                : 'Free for spreadsheets. No card needed.'}
            </p>
          </div>

          <div>
            {/* Sign in / Sign up */}
            <div role="tablist" aria-label="Account" className="flex gap-1 rounded-xl bg-muted p-1">
              <button type="button" role="tab" aria-selected={mode === 'signin'} onClick={() => setMode('signin')} className={segment}>
                Sign in
              </button>
              <button type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => setMode('signup')} className={segment}>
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
      <aside className="hidden flex-1 flex-col justify-center gap-10 border-l bg-accent/40 dot-grid px-12 py-10 md:flex lg:px-16">
        <div className="max-w-md space-y-3">
          <p className="text-sm font-semibold text-primary">Spreadsheet → JSON, SQL, XML, CSV</p>
          <h2 className="text-4xl font-extrabold tracking-tight text-balance">Spreadsheets in. Clean data out.</h2>
          <p className="text-sm text-muted-foreground">
            Upload a file, pick the sheet and the output, download the result. Every job stays in your history.
          </p>
        </div>

        <div className="flex max-w-lg flex-col gap-4 lg:flex-row lg:items-center" aria-hidden="true">
          <table className="overflow-hidden rounded-xl border bg-card text-xs shadow-sm">
            <tbody>
              {SAMPLE.map((row, r) => (
                <tr key={r} className={r === 0 ? 'bg-header' : 'border-t border-grid'}>
                  {row.map((v, c) => (
                    <td
                      key={c}
                      className={`px-3 py-2 ${r === 0 ? 'font-semibold text-header-foreground' : ''} ${c === 2 && r > 0 ? 'text-right tabular-nums' : ''}`}
                    >
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <ArrowRight className="size-5 shrink-0 rotate-90 self-center text-primary lg:rotate-0" />
          <pre className="rounded-xl border bg-card px-4 py-3 font-mono text-xs leading-relaxed shadow-sm">
{`[{ "order_id": "A-1042",
   "city": "Casablanca",
   "qty": 1284 }, …]`}
          </pre>
        </div>
      </aside>
    </div>
  )
}
