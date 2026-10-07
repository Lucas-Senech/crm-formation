'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { Users, BookOpen, Calendar, UserCheck, CheckCircle, MapPin, ArrowRight } from 'lucide-react'
import StatCard from '@/components/StatCard'
import Button from '@/components/Button'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import Link from 'next/link'

interface DashboardData {
  stats: {
    stagiaires: number
    modulesActifs: number
    sessionsPlanifiees: number
    inscriptions: number
    sessionsTerminees: number
  }
  sessionsAVenir: any[]
}

export default function DashboardPage() {
  const pathname = usePathname()
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const hasLoadedOnce = useRef(false)

  const loadDashboard = useCallback(async (background = false) => {
    if (!background) {
      setLoading(true)
    }

    try {
      const res = await fetch(`/api/dashboard?t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
        },
      })

      if (!res.ok) {
        throw new Error(`Erreur HTTP: ${res.status}`)
      }

      const dashboardData = await res.json()

      if (dashboardData && dashboardData.stats) {
        setData(dashboardData)
        hasLoadedOnce.current = true
      } else {
        console.error('Données invalides reçues:', dashboardData)
      }
    } catch (error) {
      console.error('Erreur chargement dashboard:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (pathname !== '/dashboard') return
    loadDashboard(hasLoadedOnce.current)
  }, [pathname, loadDashboard])

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && pathname === '/dashboard') {
        loadDashboard(true)
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [pathname, loadDashboard])

  if (loading && !data) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="text-center text-text-secondary">Chargement…</div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="text-center text-ringenwald-red">Erreur lors du chargement des données</div>
        <div className="text-center mt-4">
          <Button onClick={() => loadDashboard(false)}>Réessayer</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <header className="mb-10">
        <p className="text-accent/90 text-xs font-semibold uppercase tracking-widest mb-2">
          CRM Formation
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold text-text-primary">Tableau de bord</h1>
        <p className="text-text-secondary mt-2 capitalize">
          {format(new Date(), 'EEEE d MMMM yyyy', { locale: fr })}
        </p>
      </header>

      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5 mb-10">
        <StatCard title="Stagiaires" value={data.stats.stagiaires} icon={Users} variant="blue" />
        <StatCard title="Modules actifs" value={data.stats.modulesActifs} icon={BookOpen} variant="red" />
        <StatCard
          title="Sessions planifiées"
          value={data.stats.sessionsPlanifiees}
          icon={Calendar}
          variant="blue"
        />
        <StatCard title="Inscriptions" value={data.stats.inscriptions} icon={UserCheck} variant="red" />
        <StatCard
          title="Sessions terminées"
          value={data.stats.sessionsTerminees}
          icon={CheckCircle}
          variant="blue"
        />
      </section>

      <section className="bg-card border border-border/80 rounded-xl shadow-lg shadow-card overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-border bg-background/40">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent/15 border border-accent/25">
              <Calendar className="text-accent" size={20} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-text-primary">Prochaines formations</h2>
              <p className="text-xs text-text-secondary">Les 3 prochaines sessions</p>
            </div>
          </div>
          <Link
            href="/sessions"
            className="text-sm text-accent hover:text-accent-dark transition-colors flex items-center gap-1 shrink-0"
          >
            Toutes les sessions
            <ArrowRight size={16} />
          </Link>
        </div>

        <div className="p-4 sm:p-6">
          {!data.sessionsAVenir || data.sessionsAVenir.length === 0 ? (
            <p className="text-text-secondary text-center py-8">Aucune session à venir</p>
          ) : (
            <div className="space-y-3">
              {data.sessionsAVenir.map((session: any) => (
                <Link
                  key={session.id}
                  href={`/sessions/${session.id}`}
                  className="group flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-lg bg-background/60 border border-border hover:border-accent/40 hover:bg-background transition-all"
                >
                  <div className="min-w-0 flex-1 border-l-2 border-accent/60 pl-4 group-hover:border-accent transition-colors">
                    <p className="font-medium text-text-primary truncate">
                      {session.modules?.code && session.modules?.titre
                        ? `${session.modules.code} — ${session.modules.titre}`
                        : 'Session sans module'}
                    </p>
                    <p className="text-sm text-accent mt-1">
                      {format(new Date(session.date), 'dd MMMM yyyy · HH:mm', { locale: fr })}
                    </p>
                    {session.client && (
                      <p className="text-sm text-text-secondary mt-1 truncate">{session.client}</p>
                    )}
                    {session.adresse && (
                      <p className="text-xs text-text-secondary mt-1 flex items-start gap-1 truncate">
                        <MapPin size={12} className="shrink-0 mt-0.5" />
                        {session.adresse}
                      </p>
                    )}
                  </div>
                  <div className="sm:text-right shrink-0 pl-4 sm:pl-0">
                    <span className="inline-block text-xs font-medium px-3 py-1.5 rounded-full bg-card border border-border text-text-secondary">
                      {session.places_disponibles}/{session.places_max} places
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
