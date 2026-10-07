'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, Users, BookOpen, Calendar, MessageSquareText } from 'lucide-react'
import clsx from 'clsx'

export default function Navigation() {
  const pathname = usePathname()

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
        <div className="flex items-center justify-between h-24">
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
          <div className="flex space-x-1">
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
          </div>
        </div>
      </div>
    </nav>
  )
}
