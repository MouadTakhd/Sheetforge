import { ReactNode } from 'react'
import { Navigation } from './Navigation'

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-background antialiased">
      <Navigation />
      {/* 3rem toolbar + 2.5rem sheet tabs (toolbar only on mobile). */}
      <main className="w-full min-w-0 flex-1 px-4 pt-20 pb-16 sm:px-6 md:pt-30">
        <div className="mx-auto w-full max-w-6xl animate-in fade-in-50 duration-150">{children}</div>
      </main>
    </div>
  )
}
