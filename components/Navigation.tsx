'use client'

import Link from 'next/link'
import { useState } from 'react'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, Users, BookOpen, Calendar, MessageSquareText, LogOut } from 'lucide-react'
import { useToast } from '@/contexts/ToastContext'
import clsx from 'clsx'

export default function Navigation() {
  const pathname = usePathname()
  const [loggingOut, setLoggingOut] = useState(false)
  const { showToast } = useToast()

  const handleLogout = async () => {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' })
      if (!response.ok) throw new Error('Logout failed')
      window.location.replace('/login')
    } catch {
      showToast('Impossible de vous d�connecter. R�essayez.', 'error')
      setLoggingOut(false)
    }
  }

  const links = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/stagiaires', label: 'Stagiaires', icon: Users },
    { href: '/modules', label: 'Modules', icon: BookOpen },
    { href: '/sessions', label: 'Sessions', icon: Calendar },
    { href: '/evaluations', label: 'Retours', icon: MessageSquareText },
  ]

  return (
    <nav className="bg-card border-b border-border sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between min-h-[6rem] gap-3 py-2">
          <div className="flex items-center">
            <Link href="/dashboard" className="flex items-center h-20 hover:opacity-90 transition-opacity">
              <img
                src="/logo-nav.png"
                alt="Ringenwald Incendie"
                width={460}
                height={410}
                className="h-20 w-auto object-contain"
              />
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {links.map((link) => {
              const Icon = link.icon
              const isActive = pathname === link.href || 
                (link.href !== '/dashboard' && pathname?.startsWith(link.href))
              
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={clsx(
                    'flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors',
                    isActive
                      ? (link.href === '/stagiaires' || link.href === '/sessions' 
                          ? 'bg-ringenwald-red text-white shadow-lg shadow-ringenwald-red/30'
                          : 'bg-accent text-white shadow-lg shadow-accent/30')
                      : 'text-text-secondary hover:text-accent hover:bg-accent/10'
                  )}
                >
                  <Icon size={20} />
                  <span className="hidden sm:inline">{link.label}</span>
                </Link>
              )
            })}
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-ringenwald-red hover:bg-ringenwald-red/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ringenwald-red disabled:opacity-50 disabled:cursor-wait"
            >
              <LogOut size={20} aria-hidden="true" />
              <span>{loggingOut ? 'D�connexion...' : 'D�connexion'}</span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  )
}
