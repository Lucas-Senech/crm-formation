'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { Users, BookOpen, Calendar, UserCheck, CheckCircle, AlertTriangle, RefreshCw } from 'lucide-react'
import StatCard from '@/components/StatCard'
import Button from '@/components/Button'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import Link from 'next/link'

import { supabase } from '@/lib/supabase'
import Spinner from '@/components/Spinner'

interface DashboardData {
  stats: {
    stagiaires: number
    modulesActifs: number
    sessionsPlanifiees: number
    inscriptions: number
    sessionsTerminees: number
  }
  sessionsAVenir: any[]
  alertesRecyclage: any[]
}

export default function DashboardPage() {
  const pathname = usePathname()
  const prevPathRef = useRef<string | null>(null)
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [firstName, setFirstName] = useState<string | null>(null)

  // Charger le prénom du profil connecté
  useEffect(() => {
    const loadProfile = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        setFirstName(null)
        return
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('prenom')
        .eq('id', user.id)
        .maybeSingle()

      if (profile && 'prenom' in profile) {
        setFirstName((profile as any).prenom ?? null)
      }
    }

    loadProfile()
  }, [])

  const loadDashboard = useCallback(async (showRefreshing = false) => {
    if (showRefreshing) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }
    
    try {
      // Ajouter un timestamp pour éviter le cache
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
      
      // Vérifier que les données sont valides
      if (dashboardData && dashboardData.stats) {
        setData(dashboardData)
      } else {
        console.error('Données invalides reçues:', dashboardData)
      }
    } catch (error) {
      console.error('Erreur chargement dashboard:', error)
      // Ne pas vider les données en cas d'erreur pour garder l'affichage
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  // Recharger quand on revient sur le dashboard (navigation depuis sessions, etc.)
  useEffect(() => {
    if (pathname === '/dashboard' && prevPathRef.current !== '/dashboard') {
      loadDashboard(true)
    }
    prevPathRef.current = pathname
  }, [pathname, loadDashboard])

  // Recharger quand la page redevient visible
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadDashboard(true)
      }
    }

    const handleFocus = () => {
      loadDashboard(true)
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('focus', handleFocus)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('focus', handleFocus)
    }
  }, [loadDashboard])

  // Recharger automatiquement toutes les 45 secondes
  useEffect(() => {
    const interval = setInterval(() => {
      // Ne recharger que si la page est visible
      if (document.visibilityState === 'visible') {
        loadDashboard(true)
      }
    }, 45000) // 45 secondes

    return () => clearInterval(interval)
  }, [loadDashboard])

  // Écouter les événements de navigation pour recharger quand on revient sur le dashboard
  useEffect(() => {
    const handleRouteChange = () => {
      // Recharger après un court délai pour laisser le temps aux autres pages de sauvegarder
      setTimeout(() => {
        if (window.location.pathname === '/dashboard') {
          loadDashboard(true)
        }
      }, 500)
    }

    // Écouter les changements de route Next.js
    window.addEventListener('popstate', handleRouteChange)
    
    return () => {
      window.removeEventListener('popstate', handleRouteChange)
    }
  }, [loadDashboard])

  // Afficher les données même si en cours de rechargement (pour éviter le flash)
  if (loading && !data) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col items-center justify-center py-12 gap-3 text-text-secondary">
          <Spinner size="lg" />
          <span>Chargement...</span>
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center text-ringenwald-red">Erreur lors du chargement des données</div>
        <div className="text-center mt-4">
          <Button onClick={() => loadDashboard(false)}>
            Réessayer
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {firstName && (
        <p className="mb-2 text-sm text-text-secondary">
          Bonjour, <span className="font-medium text-white">{firstName}</span>
        </p>
      )}
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold text-white">Dashboard</h1>
        <Button
          variant="outline"
          onClick={() => loadDashboard(true)}
          disabled={refreshing || loading}
        >
          <RefreshCw 
            size={18} 
            className={`mr-2 text-ringenwald-red ${refreshing ? 'animate-spin' : ''}`} 
          />
          {refreshing ? 'Actualisation...' : 'Actualiser'}
        </Button>
      </div>

      {/* Ligne 1 : 3 cartes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <StatCard
          title="Stagiaires"
          value={data.stats.stagiaires}
          icon={Users}
          variant="blue"
        />
        <StatCard
          title="Modules actifs"
          value={data.stats.modulesActifs}
          icon={BookOpen}
          variant="red"
        />
        <StatCard
          title="Inscriptions"
          value={data.stats.inscriptions}
          icon={UserCheck}
          variant="red"
        />
      </div>

      {/* Ligne 2 : 2 cartes - Sessions planifiées + Sessions terminées (cliquables → /sessions) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <Link
          href="/sessions"
          className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 rounded-lg"
          aria-label="Voir mes sessions"
        >
          <StatCard
            title="Sessions planifiées"
            value={data.stats.sessionsPlanifiees}
            icon={Calendar}
            variant="blue"
          />
        </Link>
        <Link
          href="/sessions"
          className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 rounded-lg"
          aria-label="Voir mes sessions"
        >
          <StatCard
            title="Sessions terminées"
            value={data.stats.sessionsTerminees}
            icon={CheckCircle}
            variant="blue"
          />
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Sessions à venir */}
        <div className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg shadow-accent/5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <h2 className="text-xl font-semibold text-accent">
              3 prochaines formations
            </h2>
            <div className="flex items-center gap-3">
              {data.sessionsAVenir.length > 0 && (
                <span className="text-sm text-text-secondary">
                  {data.sessionsAVenir.length} session{data.sessionsAVenir.length > 1 ? 's' : ''}
                </span>
              )}
              <Link
                href="/sessions"
                className="text-sm font-medium text-accent hover:text-accent/80 underline underline-offset-2"
              >
                Voir mes sessions
              </Link>
            </div>
          </div>
          <div className="space-y-3">
            {!data.sessionsAVenir || data.sessionsAVenir.length === 0 ? (
              <p className="text-text-secondary">Aucune session à venir</p>
            ) : (
              data.sessionsAVenir.map((session: any) => (
                <Link
                  key={session.id}
                  href={`/sessions/${session.id}`}
                  className="block p-4 bg-background border border-border rounded-lg hover:border-ringenwald-red hover:shadow-lg hover:shadow-ringenwald-red/10 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-text-primary">
                        {session.modules?.code && session.modules?.titre
                          ? `${session.modules.code} - ${session.modules.titre}`
                          : 'Session sans module'}
                      </p>
                      <p className="text-sm text-text-secondary">
                        {(() => {
                          const d = new Date(session.date)
                          const datePart = format(d, 'dd MMMM yyyy', { locale: fr })
                          const heurePart = format(d, 'HH:mm', { locale: fr })
                          return heurePart !== '00:00' ? `${datePart} à ${heurePart}` : datePart
                        })()}
                      </p>
                      <p className="text-sm text-text-secondary">Client: {session.client}</p>
                      <p className="text-sm text-text-secondary">Adresse: {session.adresse}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-text-secondary">
                        {session.places_disponibles} place{session.places_disponibles !== 1 ? 's' : ''}/{session.places_max} place{session.places_max !== 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Alertes recyclage */}
        <div className="bg-card border border-ringenwald-red/20 rounded-lg p-6 shadow-lg shadow-ringenwald-red/5">
          <div className="flex items-center space-x-2 mb-4">
            <AlertTriangle className="text-ringenwald-red" size={24} />
            <h2 className="text-xl font-semibold text-ringenwald-red">
              Alertes recyclage (2 mois)
            </h2>
          </div>
          <div className="space-y-3">
            {!data.alertesRecyclage || data.alertesRecyclage.length === 0 ? (
              <p className="text-text-secondary">Aucune alerte</p>
            ) : (
              data.alertesRecyclage.map((alerte: any) => (
                <div
                  key={alerte.id}
                  className="p-4 bg-background border border-ringenwald-red/30 rounded-lg hover:border-ringenwald-red/50 transition-colors"
                >
                  <p className="font-medium text-text-primary">
                    {alerte.stagiaires?.prenom} {alerte.stagiaires?.nom}
                  </p>
                  <p className="text-sm text-text-secondary">
                    {alerte.sessions?.modules?.code} - {alerte.sessions?.modules?.titre}
                  </p>
                  <p className="text-sm text-ringenwald-red font-medium">
                    Expire le {format(new Date(alerte.date_fin_validite), 'dd MMMM yyyy', { locale: fr })}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
