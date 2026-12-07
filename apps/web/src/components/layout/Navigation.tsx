import { useAuth } from '@/stores/auth'
import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  BookOpen,
  CheckCircle2,
  FileSpreadsheet,
  Image,
  LayoutDashboard,
  Layers,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Plug,
  Settings,
  Sun,
  X,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@sheetforge/ui/components/dropdown-menu'
import { Button } from '@sheetforge/ui/components/button'
import { useTheme } from '@sheetforge/ui/components/theme-provider'
import axios from 'axios'

/** Any screen can open the Pro request form: window.dispatchEvent(new CustomEvent(PRO_GATE_EVENT, { detail: 'Documents' })) */
export const PRO_GATE_EVENT = 'sheetforge:pro-gate'

export function openProGate(feature: string) {
  window.dispatchEvent(new CustomEvent(PRO_GATE_EVENT, { detail: feature }))
}

const LINKS = [
  { to: '/home', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/convert', label: 'Convert', icon: Layers },
] as const

const PRO_FEATURES = [
  { label: 'Documents', feature: 'Document conversion', icon: BookOpen },
  { label: 'Images', feature: 'Image to text (OCR)', icon: Image },
] as const

const navItem =
  'flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&.active]:bg-primary/10 [&.active]:text-primary'

function ProTag() {
  return (
    <span className="rounded-md border border-border px-1.5 py-px text-[11px] font-semibold text-muted-foreground">
      Pro
    </span>
  )
}

export function Navigation() {
  const navigate = useNavigate()
  const router = useRouter()
  const { resolvedTheme, setTheme } = useTheme()

  const isAuthenticated = useAuth((state) => state.isAuthenticated)
  const user = useAuth((state) => state.user)
  const logout = useAuth((state) => state.logout)

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  // Pro request form
  const [targetFeature, setTargetFeature] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  const openGate = (feature: string) => {
    setIsMobileMenuOpen(false)
    setTargetFeature(feature)
    setEmail(user?.email ?? '')
    setMessage('')
    setStatus('idle')
  }
  const closeGate = () => setTargetFeature(null)

  useEffect(() => {
    const onGate = (e: Event) => openGate((e as CustomEvent<string>).detail)
    window.addEventListener(PRO_GATE_EVENT, onGate)
    return () => window.removeEventListener(PRO_GATE_EVENT, onGate)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.email])

  useEffect(() => {
    if (!targetFeature) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeGate()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [targetFeature])

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const accessKey = import.meta.env.VITE_WEB3FORMS_ACCESS_KEY
    if (!accessKey) {
      setStatus('error')
      return
    }
    setStatus('sending')
    try {
      const response = await axios.post(
        'https://api.web3forms.com/submit',
        {
          access_key: accessKey,
          email,
          message,
          subject: `SheetForge Pro request: ${targetFeature} (${email})`,
          from_name: 'SheetForge',
          feature_context: targetFeature,
        },
        { headers: { 'Content-Type': 'application/json', Accept: 'application/json' } },
      )
      // Only say "sent" when it really was.
      setStatus(response.data?.success ? 'sent' : 'error')
    } catch (err) {
      console.error('Pro request failed', err)
      setStatus('error')
    }
  }

  const handleLogout = async () => {
    setIsMobileMenuOpen(false)
    await logout()
    router.invalidate()
    void navigate({ to: '/auth' })
  }

  if (!isAuthenticated) {
    return null
  }

  const initials = user
    ? `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase() || 'U'
    : 'U'
  const fullName = user?.fullName || [user?.firstName, user?.lastName].filter(Boolean).join(' ')

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 top-0 z-50 h-16 w-full border-b border-border/60 bg-background/90 px-4 backdrop-blur-md sm:px-6 lg:px-8"
    >
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4">
        {/* Logo: goes home */}
        <Link
          to="/home"
          className="flex shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <FileSpreadsheet className="size-4" aria-hidden="true" />
          </span>
          <span className="text-base font-black tracking-tight">SheetForge</span>
        </Link>

        {/* Desktop links */}
        <div className="hidden flex-1 items-center justify-center gap-1 md:flex">
          {LINKS.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className={navItem}>
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              {label}
            </Link>
          ))}
          {PRO_FEATURES.map(({ label, feature, icon: Icon }) => (
            <button key={label} type="button" onClick={() => openGate(feature)} className={navItem} aria-haspopup="dialog">
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              {label}
              <ProTag />
            </button>
          ))}
          <Link to="/features" className={navItem}>
            <Plug className="size-4 shrink-0" aria-hidden="true" />
            Integrations
          </Link>
        </div>

        {/* Account */}
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="size-9 rounded-xl text-muted-foreground hover:text-foreground"
          >
            {resolvedTheme === 'dark' ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Account menu"
              className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-primary/10 text-xs font-black text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {user?.profilePicture ? (
                <img src={user.profilePicture} alt="" className="size-full object-cover" loading="lazy" />
              ) : (
                initials
              )}
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="mt-2 w-56 rounded-xl p-1.5">
              <div className="flex flex-col gap-0.5 px-2.5 py-2">
                <span className="truncate text-sm font-semibold">{fullName || 'Your account'}</span>
                <span className="truncate text-xs text-muted-foreground">{user?.email}</span>
              </div>
              <div className="my-1 h-px bg-border" />
              <DropdownMenuItem onClick={() => navigate({ to: '/about' })} className="gap-2 rounded-lg px-2.5 py-2 text-sm">
                <Settings className="size-4 text-muted-foreground" aria-hidden="true" />
                Account settings
              </DropdownMenuItem>
              <div className="my-1 h-px bg-border" />
              <DropdownMenuItem
                onClick={handleLogout}
                className="gap-2 rounded-lg px-2.5 py-2 text-sm text-destructive focus:bg-destructive/10 focus:text-destructive"
              >
                <LogOut className="size-4" aria-hidden="true" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMobileMenuOpen}
            className="size-9 rounded-xl text-muted-foreground md:hidden"
          >
            {isMobileMenuOpen ? <X className="size-4" aria-hidden="true" /> : <Menu className="size-4" aria-hidden="true" />}
          </Button>
        </div>
      </div>

      {/* Mobile menu */}
      {isMobileMenuOpen && (
        <div className="fixed inset-x-0 top-16 bottom-0 z-[100] flex flex-col gap-1 border-t border-border bg-background p-4 md:hidden">
          {LINKS.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} onClick={() => setIsMobileMenuOpen(false)} className={`${navItem} min-h-11 text-base`}>
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              {label}
            </Link>
          ))}
          {PRO_FEATURES.map(({ label, feature, icon: Icon }) => (
            <button key={label} type="button" onClick={() => openGate(feature)} className={`${navItem} min-h-11 text-base`}>
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              {label}
              <ProTag />
            </button>
          ))}
          <Link to="/features" onClick={() => setIsMobileMenuOpen(false)} className={`${navItem} min-h-11 text-base`}>
            <Plug className="size-5 shrink-0" aria-hidden="true" />
            Integrations
          </Link>
        </div>
      )}

      {/* Pro request dialog */}
      {targetFeature &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[999999] flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-100"
            onClick={closeGate}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="pro-gate-title"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card text-left shadow-xl animate-in zoom-in-95 duration-100"
            >
              <div className="flex items-start justify-between gap-4 p-5 pb-0">
                <div className="space-y-1">
                  <h2 id="pro-gate-title" className="text-lg font-black tracking-tight">
                    {status === 'sent' ? 'Request sent' : `${targetFeature} is a Pro feature`}
                  </h2>
                  {status !== 'sent' && (
                    <p className="text-sm text-muted-foreground">
                      Tell us what you need and we'll email you when it's ready for your account.
                    </p>
                  )}
                </div>
                <Button variant="ghost" size="icon" onClick={closeGate} aria-label="Close" className="-mt-1 -mr-2 size-8 rounded-lg">
                  <X className="size-4" aria-hidden="true" />
                </Button>
              </div>

              <div className="p-5">
                {status === 'sent' ? (
                  <div className="space-y-4">
                    <p className="flex items-start gap-2 text-sm text-muted-foreground">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                      We got it. We'll reply to {email}.
                    </p>
                    <Button onClick={closeGate} className="w-full rounded-xl">
                      Done
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleRequestSubmit} className="space-y-4" noValidate>
                    <div className="space-y-1.5">
                      <label htmlFor="pro-email" className="text-sm font-semibold">
                        Email
                      </label>
                      <input
                        id="pro-email"
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="you@company.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-primary focus:ring-2 focus:ring-ring/30 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="pro-message" className="text-sm font-semibold">
                        What do you want to convert?
                      </label>
                      <textarea
                        id="pro-message"
                        required
                        rows={3}
                        placeholder="File types, how many per month, where the result goes…"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        className="w-full resize-none rounded-lg border border-border bg-background p-3 text-sm leading-relaxed focus:border-primary focus:ring-2 focus:ring-ring/30 focus:outline-none"
                      />
                    </div>

                    {status === 'error' && (
                      <p role="alert" className="text-sm text-destructive">
                        Your request wasn't sent. Check your connection and try again.
                      </p>
                    )}

                    <div className="flex justify-end gap-2 pt-1">
                      <Button type="button" variant="outline" onClick={closeGate} className="rounded-xl">
                        Cancel
                      </Button>
                      <Button type="submit" disabled={status === 'sending' || !email || !message} className="rounded-xl">
                        {status === 'sending' && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                        {status === 'sending' ? 'Sending…' : 'Request access'}
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </nav>
  )
}
