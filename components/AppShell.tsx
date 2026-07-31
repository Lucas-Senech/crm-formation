'use client'

import { usePathname } from 'next/navigation'
import Navigation from '@/components/Navigation'

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isStandalonePublicPage =
    pathname?.startsWith('/login') ||
    pathname?.startsWith('/evaluation/')

  if (isStandalonePublicPage) {
    return (
      <main className="min-h-screen bg-background">
        {children}
      </main>
    )
  }

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-background">{children}</main>
    </>
  )
}
