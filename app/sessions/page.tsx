'use client'

import { useEffect, useState } from 'react'
import { Plus, Search, Edit, Trash2, Eye, Calendar, MapPin, User, ArrowRight, ChevronDown } from 'lucide-react'
import Button from '@/components/Button'
import Modal from '@/components/Modal'
import SessionForm from '@/components/SessionForm'
import Link from 'next/link'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { formatSessionStatut } from '@/lib/labels'

interface Module {
  id: string
  titre: string
  code: string
}

interface Session {
  id: string
  date: string
  client: string
  adresse: string
  places_disponibles: number
  places_max: number
  statut: string
  modules?: {
    titre: string
    code: string
  }
  formateurs?: {
    nom: string
    prenom: string
  }
}

export default function SessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [modules, setModules] = useState<Module[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statutFilter, setStatutFilter] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<Session | null>(null)

  useEffect(() => {
    fetch('/api/modules')
      .then(res => res.json())
      .then(data => setModules(data.modules || []))
      .catch(console.error)
  }, [])

  const loadSessions = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (search) params.append('search', search)
      if (statutFilter) params.append('statut', statutFilter)

      const res = await fetch(`/api/sessions?${params}`)
      const data = await res.json()
      if (!res.ok) {
        console.error('Erreur API sessions:', data.error)
        setSessions([])
        return
      }
      const list: Session[] = data.sessions || []

      const statutOrder: Record<string, number> = {
        planifiee: 0,
        en_cours: 0,
        terminee: 1,
        annulee: 2,
      }

      const sorted = [...list].sort((a, b) => {
        const wa = statutOrder[a.statut] ?? 99
        const wb = statutOrder[b.statut] ?? 99
        if (wa !== wb) return wa - wb

        const dateA = new Date(a.date).getTime()
        const dateB = new Date(b.date).getTime()
        // Terminées : plus récentes en haut
        if (a.statut === 'terminee' && b.statut === 'terminee') {
          return dateB - dateA
        }
        // Planifiées (et autres) : prochaines dates en haut
        return dateA - dateB
      })

      setSessions(sorted)
    } catch (error) {
      console.error('Erreur chargement sessions:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSessions()
  }, [search, statutFilter])

  const handleSubmit = async (formData: any) => {
    try {
      const url = editingSession
        ? `/api/sessions/${editingSession.id}`
        : '/api/sessions'
      const method = editingSession ? 'PUT' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      if (!res.ok) {
        const error = await res.json()
        alert(error.error || 'Erreur lors de l\'enregistrement')
        return
      }

      setIsModalOpen(false)
      setEditingSession(null)
      loadSessions()
    } catch (error) {
      console.error('Erreur:', error)
      alert('Erreur lors de l\'enregistrement')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette session ?')) return

    try {
      const res = await fetch(`/api/sessions/${id}`, { method: 'DELETE' })
      if (res.ok) {
        loadSessions()
      } else {
        alert('Erreur lors de la suppression')
      }
    } catch (error) {
      console.error('Erreur:', error)
      alert('Erreur lors de la suppression')
    }
  }

  const getStatutColor = (statut: string) => {
    switch (statut) {
      case 'planifiee':
        return 'bg-accent/15 text-accent border border-accent/30'
      case 'en_cours':
        return 'bg-sky-50 text-sky-700 border border-sky-200'
      case 'terminee':
        return 'bg-emerald-50 text-emerald-700 border border-emerald-200'
      case 'annulee':
        return 'bg-ringenwald-red/15 text-ringenwald-red border border-ringenwald-red/30'
      default:
        return 'bg-card border border-border text-text-secondary'
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold text-text-primary">Sessions</h1>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => {
            setEditingSession(null)
            setIsModalOpen(true)
          }}>
            <Plus size={18} className="mr-2" />
            Nouvelle session
          </Button>
        </div>
      </div>

      {/* Filtres */}
      <div className="mb-6 rounded-xl border border-border bg-card p-4 shadow-card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1 min-w-0">
            <label htmlFor="sessions-search" className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-text-secondary">
              Recherche
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
                size={18}
                aria-hidden
              />
              <input
                id="sessions-search"
                type="search"
                placeholder="Module, client, adresse, formateur…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-lg border border-border bg-background py-2.5 pl-10 pr-4 text-sm text-text-primary shadow-inner placeholder:text-text-secondary/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
              />
            </div>
          </div>
          <div className="w-full sm:w-56 shrink-0">
            <label htmlFor="sessions-statut" className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-text-secondary">
              Statut
            </label>
            <div className="relative">
              <select
                id="sessions-statut"
                value={statutFilter}
                onChange={(e) => setStatutFilter(e.target.value)}
                className="w-full appearance-none rounded-lg border border-border bg-background py-2.5 pl-4 pr-10 text-sm text-text-primary shadow-inner focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
              >
                <option value="">Tous les statuts</option>
                <option value="planifiee">Planifiée</option>
                <option value="terminee">Terminée</option>
                <option value="annulee">Annulée</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary"
                size={18}
                aria-hidden
              />
            </div>
          </div>
        </div>
      </div>

      {/* Liste */}
      {loading ? (
        <div className="text-center text-text-secondary py-12">Chargement...</div>
      ) : sessions.length === 0 ? (
        <div className="text-center text-text-secondary py-12">Aucune session trouvée</div>
      ) : (
        <div className="space-y-4">
          {sessions.map((session) => (
            <article
              key={session.id}
              className="group bg-card border border-border/80 rounded-xl overflow-hidden hover:border-accent/35 hover:shadow-lg hover:shadow-card-hover transition-all"
            >
              <Link href={`/sessions/${session.id}`} className="block p-5">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div className="min-w-0 flex-1 border-l-2 border-accent/50 pl-4 group-hover:border-accent transition-colors">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <h3 className="text-lg font-semibold text-text-primary group-hover:text-accent transition-colors">
                        {session.modules?.code} — {session.modules?.titre}
                      </h3>
                      <span className={`px-2.5 py-0.5 text-xs font-medium rounded-md ${getStatutColor(session.statut)}`}>
                        {formatSessionStatut(session.statut)}
                      </span>
                    </div>

                    <p className="text-sm text-accent font-medium flex items-center gap-2">
                      <Calendar size={14} className="shrink-0" />
                      {format(new Date(session.date), 'dd MMMM yyyy · HH:mm', { locale: fr })}
                    </p>

                    <p className="text-sm text-text-secondary mt-2 truncate">{session.client}</p>

                    <p className="text-xs text-text-secondary mt-1 flex items-start gap-1.5 line-clamp-2">
                      <MapPin size={12} className="shrink-0 mt-0.5 text-accent/80" />
                      {session.adresse}
                    </p>

                    {session.formateurs && (
                      <p className="text-xs text-text-secondary mt-2 flex items-center gap-1.5">
                        <User size={12} className="shrink-0 text-accent/80" />
                        {session.formateurs.prenom} {session.formateurs.nom}
                      </p>
                    )}
                  </div>

                  <div className="flex sm:flex-col items-start sm:items-end gap-3 shrink-0">
                    <span className="inline-block text-xs font-medium px-3 py-1.5 rounded-full bg-background border border-border text-text-secondary">
                      {session.places_disponibles}/{session.places_max} places
                    </span>
                    <ArrowRight
                      size={18}
                      className="text-text-secondary opacity-0 group-hover:opacity-100 group-hover:text-accent transition-all hidden sm:block"
                    />
                  </div>
                </div>
              </Link>

              <div className="flex items-center gap-2 px-4 py-3 border-t border-border bg-background/50">
                <Link href={`/sessions/${session.id}`} className="flex-1 sm:flex-none">
                  <Button variant="outline" className="w-full sm:w-auto text-sm">
                    <Eye size={16} className="mr-1.5 text-ringenwald-red" />
                    Voir
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  aria-label="Modifier"
                  onClick={() => {
                    setEditingSession(session)
                    setIsModalOpen(true)
                  }}
                >
                  <Edit size={16} />
                </Button>
                <Button
                  variant="danger"
                  aria-label="Supprimer"
                  onClick={() => handleDelete(session.id)}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setEditingSession(null)
        }}
        title={editingSession ? 'Modifier la session' : 'Nouvelle session'}
      >
        <SessionForm
          initialData={editingSession || undefined}
          modules={modules}
          onSubmit={handleSubmit}
          onCancel={() => {
            setIsModalOpen(false)
            setEditingSession(null)
          }}
        />
      </Modal>
    </div>
  )
}
