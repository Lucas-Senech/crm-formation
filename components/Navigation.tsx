'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LayoutDashboard, Users, BookOpen, Calendar, LogOut } from 'lucide-react'
import clsx from 'clsx'
import { useCallback } from 'react'

export default function Navigation() {
  const pathname = usePathname()
  const router = useRouter()
  const handleLogout = useCallback(async () => {
    // Déconnexion Supabase : supprime la session côté client
    const { supabase } = await import('@/lib/supabase')
    await supabase.auth.signOut()

    // Nettoyer le cookie d'auth utilisé par le middleware
    document.cookie = 'crm_auth=; path=/; max-age=0'

    // Redirection vers la page de login (le middleware bloquera ensuite tout le reste)
    router.push('/login')
  }, [router])

  const links = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/stagiaires', label: 'Stagiaires', icon: Users },
    { href: '/modules', label: 'Modules', icon: BookOpen },
    { href: '/sessions', label: 'Sessions', icon: Calendar },
  ]

  return (
    <nav className="bg-card border-b border-border sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-24">
          <div className="flex items-center space-x-4">
            <Link href="/dashboard" className="flex items-center h-20 hover:opacity-90 transition-opacity">
              <img
                src="/logo-ringenwald.svg"
                alt="Ringenwald Incendie"
                className="h-20 w-auto object-contain"
              />
            </Link>
          </div>
          <div className="flex items-center space-x-3">
            <div className="flex space-x-1">
              {links.map((link) => {
                const Icon = link.icon
                const isActive =
                  pathname === link.href ||
                  (link.href !== '/dashboard' && pathname?.startsWith(link.href))

                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={clsx(
                      'flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors',
                      isActive
                        ? link.href === '/stagiaires' || link.href === '/sessions'
                          ? 'bg-ringenwald-red text-white shadow-lg shadow-ringenwald-red/30'
                          : 'bg-accent text-white shadow-lg shadow-accent/30'
                        : 'text-text-secondary hover:text-accent hover:bg-accent/5'
                    )}
                  >
                    <Icon size={20} />
                    <span className="hidden sm:inline">{link.label}</span>
                  </Link>
                )
              })}
            </div>
            <button
              onClick={handleLogout}
              className="p-2 rounded-full border border-white/40 text-white hover:bg-white/10 hover:border-white transition-colors"
              aria-label="Déconnexion"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </div>
    </nav>
  )
}
