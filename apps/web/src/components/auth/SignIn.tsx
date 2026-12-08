// src/components/auth/SignInForm.tsx
import { useState } from 'react'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { useAuth } from '@/stores/auth'
import { Input } from '@sheetforge/ui/components/input'
import { Label } from '@sheetforge/ui/components/label'
import { Button } from '@sheetforge/ui/components/button'
import { Alert, AlertDescription } from '@sheetforge/ui/components/alert'
import { Mail, Lock, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react'
import axios from 'axios'
import api from '@/lib/api'

export function SignInForm() {
  const navigate = useNavigate()
  const router = useRouter()
  const login = useAuth((state) => state.login)
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({ email: '', password: '' })

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setError(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.email || !form.password) {
      setError('Please provide your email and password.')
      return
    }

    setIsLoading(true)
    try {
      const response = await api.post('/login_check', {
        email: form.email,
        password: form.password,
      })
      login(response.data.token)
      // Back to the page that sent them here (only same-site paths), else the dashboard.
      const back = new URLSearchParams(window.location.search).get('redirect')
      if (back && back.startsWith('/') && !back.startsWith('//')) router.history.push(back)
      else void navigate({ to: '/home' })
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response) {
        setError(err.response.data.message || 'Invalid email or password.')
      } else {
        setError("Couldn't reach the server. Please try again.")
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-4 animate-in fade-in-50 duration-200 w-full">
      

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {/* Clean Email Row */}
        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-sm font-semibold">
            Email
          </Label>
          <div className="relative flex items-center">
            <Mail className="absolute left-3 h-4 w-4 text-muted-foreground/60 pointer-events-none" aria-hidden="true" />
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
              value={form.email}
              onChange={handleChange}
              disabled={isLoading}
              className="pl-9 h-10 bg-background border-border/80 text-sm shadow-sm"
            />
          </div>
        </div>

        {/* Clean Password Row */}
        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-sm font-semibold">
            Password
          </Label>
          <div className="relative flex items-center">
            <Lock className="absolute left-3 h-4 w-4 text-muted-foreground/60 pointer-events-none" aria-hidden="true" />
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              value={form.password}
              onChange={handleChange}
              disabled={isLoading}
              className="pl-9 pr-10 h-10 bg-background border-border/80 text-sm shadow-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 flex size-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {error && (
          <Alert variant="destructive" className="bg-destructive/5 border-destructive/20 py-2 px-3 text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <AlertDescription className="text-sm ml-1" role="alert">{error}</AlertDescription>
          </Alert>
        )}

        <Button
          type="submit"
          disabled={isLoading}
          className="w-full h-10 gap-2 text-sm font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm transition-all"
        >
          {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{isLoading ? 'Signing in…' : 'Sign in'}</span>
        </Button>
      </form>
    </div>
  )
}