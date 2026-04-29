'use client'

import { useEffect, useState } from 'react'
import { Plus, Search, Edit, Trash2, Eye } from 'lucide-react'
import Button from '@/components/Button'
import Modal from '@/components/Modal'
import SessionForm from '@/components/SessionForm'
import Link from 'next/link'
import { formatSessionDateTimeLineParis } from '@/lib/sessionDateParis'
import { useToast } from '@/contexts/ToastContext'
import { useConfirm } from '@/contexts/ConfirmContext'
import Spinner from '@/components/Spinner'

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
  const { showToast } = useToast()
  const { confirm } = useConfirm()
  const [sessions, setSessions] = useState<Session[]>([])
  const [modules, setModules] = useState<Module[]>([])
  const [formateurs, setFormateurs] = useState<{ id: string; nom: string; prenom: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statutFilter, setStatutFilter] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<Session | null>(null)

  useEffect(() => {
    Promise.all([
      fetch('/api/modules', { cache: 'no-store' }).then(res => res.json()).then(data => setModules(data.modules || [])),
      fetch('/api/formateurs', { cache: 'no-store' }).then(res => res.json()).then(data => setFormateurs(data.formateurs || []))
    ]).catch(console.error)
  }, [])

  const loadSessions = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (search) params.append('search', search)
      if (statutFilter) params.append('statut', statutFilter)

      const res = await fetch(`/api/sessions?${params}`)
      const data = await res.json()
      const list: Session[] = data.sessions || []

      const statutOrder: Record<string, number> = {
        terminee: 0,
        planifiee: 1,
        annulee: 2,
      }

      const sorted = [...list].sort((a, b) => {
        const wa = statutOrder[a.statut] ?? 99
        const wb = statutOrder[b.statut] ?? 99
        if (wa !== wb) return wa - wb

        const da = new Date(a.date).getTime()
        const db = new Date(b.date).getTime()

        // Terminées : plus récentes en haut, plus anciennes en bas
        if (a.statut === 'terminee') {
          return db - da
        }
        // Planifiées : prochaines dates en haut
        if (a.statut === 'planifiee') {
          return da - db
        }
        // Annulées : plus récentes en haut
        return db - da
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

      const payload = { ...formData }
      if (payload.date) {
        payload.date = new Date(payload.date).toISOString()
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const error = await res.json()
        showToast(error.error || 'Erreur lors de l\'enregistrement', 'error')
        return
      }

      setIsModalOpen(false)
      setEditingSession(null)
      loadSessions()
      showToast(
        editingSession
          ? 'Session modifiée. Les attestations ont été réinitialisées : régénérez-les depuis la fiche session.'
          : 'Session créée.',
        'success'
      )
    } catch (error) {
      console.error('Erreur:', error)
      showToast('Erreur lors de l\'enregistrement', 'error')
    }
  }

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: 'Supprimer la session',
      message: 'Êtes-vous sûr de vouloir supprimer cette session ?',
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return

    try {
      const res = await fetch(`/api/sessions/${id}`, { method: 'DELETE' })
      if (res.ok) {
        loadSessions()
        showToast('Session supprimée.', 'success')
      } else {
        showToast('Erreur lors de la suppression', 'error')
      }
    } catch (error) {
      console.error('Erreur:', error)
      showToast('Erreur lors de la suppression', 'error')
    }
  }

  const getStatutColor = (statut: string) => {
    switch (statut) {
      case 'planifiee': return 'bg-accent/20 text-accent border border-accent/30'
      case 'terminee': return 'bg-ringenwald-red/20 text-ringenwald-red border border-ringenwald-red/30'
      case 'annulee': return 'bg-ringenwald-red/20 text-ringenwald-red border border-ringenwald-red/30'
      default: return 'bg-card border border-border text-text-secondary'
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-white">Sessions</h1>
        <Button onClick={() => {
          setEditingSession(null)
          setIsModalOpen(true)
        }}>
          <Plus size={18} className="mr-2" />
          Nouvelle session
        </Button>
      </div>

      {/* Filtres */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-text-secondary" size={20} />
          <input
            type="text"
            placeholder="Rechercher (module, client, adresse, formateur)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <select
          value={statutFilter}
          onChange={(e) => setStatutFilter(e.target.value)}
          className="px-4 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
        >
          <option value="">Tous les statuts</option>
          <option value="planifiee">Planifiée</option>
          <option value="terminee">Terminée</option>
          <option value="annulee">Annulée</option>
        </select>
      </div>

      {/* Liste */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 gap-3 text-text-secondary">
          <Spinner size="lg" />
          <span>Chargement...</span>
        </div>
      ) : sessions.length === 0 ? (
        <div className="text-center text-text-secondary py-12">Aucune session trouvée</div>
      ) : (
        <div className="space-y-4">
          {sessions.map(session => (
            <div
              key={session.id}
              className={`bg-card border ${
                sessions.indexOf(session) % 2 === 0
                  ? 'border-accent/20 hover:border-accent/40 hover:shadow-accent/5'
                  : 'border-ringenwald-red/20 hover:border-ringenwald-red/40 hover:shadow-ringenwald-red/5'
              } rounded-lg p-6 hover:shadow-lg transition-all`}
            >
              <div className="flex flex-col space-y-3">
                {/* Titre + statut */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold text-text-primary">
                    {session.modules?.code} - {session.modules?.titre}
                  </h3>
                  <span className={`px-2 py-1 text-xs rounded ${getStatutColor(session.statut)}`}>
                    {session.statut}
                  </span>
                </div>

                {/* Infos principales */}
                <div className="space-y-1 text-sm text-text-secondary">
                  <p>{formatSessionDateTimeLineParis(session.date)}</p>
                  <p>Client: {session.client}</p>
                  <p>Adresse: {session.adresse}</p>
                  {session.formateurs && (
                    <p>
                      Formateur: {session.formateurs.prenom} {session.formateurs.nom}
                    </p>
                  )}
                </div>

                {/* Places + actions */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 mt-2 border-t border-border/60">
                  <p className="text-sm text-text-secondary">
                    Places : {session.places_disponibles} / {session.places_max}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                    <Link href={`/sessions/${session.id}`} className="w-full sm:w-auto">
                      <Button variant="outline" className="w-full sm:w-auto">
                        <Eye size={16} className="mr-1 text-ringenwald-red" />
                        Voir
                      </Button>
                    </Link>
                    <Button
                      variant="outline"
                      className="w-full sm:w-auto"
                      onClick={() => {
                        setEditingSession(session)
                        setIsModalOpen(true)
                      }}
                    >
                      <Edit size={16} />
                    </Button>
                    <Button
                      variant="danger"
                      className="w-full sm:w-auto"
                      onClick={() => handleDelete(session.id)}
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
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
          formateurs={formateurs}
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
