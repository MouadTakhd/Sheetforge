import { redirect } from '@tanstack/react-router'
import { TOKEN_KEY } from './api'

/** Route guard for signed-in pages: no token → sign-in page, then back here. */
export function requireAuth({ location }: { location: { href: string } }) {
  if (typeof window !== 'undefined' && !localStorage.getItem(TOKEN_KEY)) {
    throw redirect({ to: '/auth', search: { redirect: location.href } })
  }
}

/** For /auth: already signed in → go to the dashboard. */
export function redirectIfSignedIn() {
  if (typeof window !== 'undefined' && localStorage.getItem(TOKEN_KEY)) {
    throw redirect({ to: '/home' })
  }
}
