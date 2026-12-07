import { ReactNode } from 'react'
import { Navigation } from './Navigation'

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-background antialiased">
      <Navigation />
      {/* Content sits directly on the page: no box-in-a-box frame around every screen. */}
      <main className="w-full min-w-0 flex-1 px-4 pt-24 pb-12 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-6xl animate-in fade-in-50 duration-200">{children}</div>
      </main>
    </div>
  )
}
