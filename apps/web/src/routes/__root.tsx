// src/routes/__root.tsx
import { createRootRoute, HeadContent, Outlet, useRouterState } from '@tanstack/react-router'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Layout } from '@/components/layout/Layout'
import { useAuth } from '@/stores/auth'
import { TOKEN_KEY } from '@/lib/api'

// Router devtools only in development builds.
const RouterDevtools = import.meta.env.DEV
  ? lazy(() => import('@tanstack/react-router-devtools').then((m) => ({ default: m.TanStackRouterDevtools })))
  : () => null

/** Pages that render without the signed-in app shell. */
const PUBLIC_PATHS = ['/', '/auth']
const isPublicPath = (pathname: string) =>
  PUBLIC_PATHS.some((p) => pathname === p || (p !== '/' && pathname.startsWith(`${p}/`)))

export const Route = createRootRoute({
  component: RootComponent,
})

function RootComponent() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const user = useAuth((s) => s.user)
  const fetchMe = useAuth((s) => s.fetchMe)
  const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null

  // Load the signed-in user once per session (a 401 clears the token and goes to /auth).
  const [isHydrating, setIsHydrating] = useState(!!token && !user)
  useEffect(() => {
    if (!token || user) {
      setIsHydrating(false)
      return
    }
    void fetchMe().finally(() => setIsHydrating(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  const isPublic = isPublicPath(pathname)

  let content: React.ReactNode
  if (isPublic) {
    content = <Outlet />
  } else if (isHydrating) {
    content = (
      <div className="flex h-screen w-screen items-center justify-center bg-background" role="status">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="size-6 animate-spin text-primary" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">Loading your workspace…</p>
        </div>
      </div>
    )
  } else {
    content = (
      <Layout>
        <Outlet />
      </Layout>
    )
  }

  return (
    <>
      <HeadContent />
      {content}
      <Suspense fallback={null}>
        <RouterDevtools />
      </Suspense>
    </>
  )
}
