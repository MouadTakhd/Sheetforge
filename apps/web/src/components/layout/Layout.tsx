import { ReactNode } from 'react'
import { Navigation } from './Navigation'

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-background antialiased">
      <Navigation />
      {/* Below the 4rem fixed top nav. */}
      <main className="w-full min-w-0 flex-1 px-4 pt-24 pb-16 sm:px-6">
        <div className="mx-auto w-full max-w-6xl animate-in fade-in-50 duration-150">{children}</div>
      </main>
    </div>
  )
}
