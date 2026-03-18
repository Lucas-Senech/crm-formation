'use client'

import { useEffect, useState, type ComponentProps } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Edit, Trash2, FileText, ExternalLink } from 'lucide-react'
import Button from '@/components/Button'
import Link from 'next/link'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import Modal from '@/components/Modal'
import ModuleForm from '@/components/ModuleForm'
import { useToast } from '@/contexts/ToastContext'
import { useConfirm } from '@/contexts/ConfirmContext'
import Spinner from '@/components/Spinner'

interface Module {
  id: string
  code: string
  titre: string
  description?: string
  duree: number
  duree_unite?: string
  programme_pdf_url?: string
  programme_ppt_url?: string
  prix?: number
  prerequis?: string
  objectifs?: string
  contenu?: string
  duree_validite?: number
  actif: boolean
  sessions?: Array<{
    id: string
    date: string
    client: string
    adresse: string
    statut: string
    places_disponibles: number
    places_max: number
  }>
}

export default function ModuleDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { showToast } = useToast()
  const { confirm } = useConfirm()
  const [module, setModule] = useState<Module | null>(null)
  const [loading, setLoading] = useState(true)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)

  useEffect(() => {
    const loadModule = async () => {
      try {
        const moduleId = typeof params.id === 'string' ? params.id : await Promise.resolve(params.id)
        const res = await fetch(`/api/modules/${moduleId}`)
        if (!res.ok) {
          setLoading(false)
          return
        }
        const data = await res.json()
        setModule(data.module)
      } catch (error) {
        console.error('Erreur:', error)
      } finally {
        setLoading(false)
      }
    }
    loadModule()
  }, [params.id])

  const handleDelete = async () => {
    const ok = await confirm({
      title: 'Supprimer le module',
      message: 'Êtes-vous sûr de vouloir supprimer ce module ? Cette action est irréversible et supprimera toutes les sessions associées.',
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return

    try {
      const moduleId = typeof params.id === 'string' ? params.id : await Promise.resolve(params.id)
      const res = await fetch(`/api/modules/${moduleId}`, { method: 'DELETE' })
      if (res.ok) {
        showToast('Module supprimé.', 'success')
        router.push('/modules')
      } else {
        showToast('Erreur lors de la suppression', 'error')
      }
    } catch (error) {
      console.error('Erreur:', error)
      showToast('Erreur lors de la suppression', 'error')
    }
  }

  const handleUpdate = async (formData: any) => {
    try {
      const moduleId = typeof params.id === 'string' ? params.id : await Promise.resolve(params.id)
      const res = await fetch(`/api/modules/${moduleId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      if (!res.ok) {
        const error = await res.json()
        showToast(error.error || 'Erreur lors de la modification', 'error')
        return
      }

      const data = await res.json()
      setModule(data.module)
      setIsEditModalOpen(false)
      showToast('Module modifié.', 'success')
    } catch (error) {
      console.error('Erreur:', error)
      showToast('Erreur lors de la modification', 'error')
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col items-center justify-center py-12 gap-3 text-text-secondary">
          <Spinner size="lg" />
          <span>Chargement...</span>
        </div>
      </div>
    )
  }

  if (!module) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center text-ringenwald-red">Module non trouvé</div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <Link href="/modules">
          <Button variant="outline">
            <ArrowLeft size={18} className="mr-2 text-ringenwald-red" />
            Retour
          </Button>
        </Link>
        <div className="flex space-x-3">
          <Button variant="outline" onClick={() => setIsEditModalOpen(true)}>
            <Edit size={18} className="mr-2 text-ringenwald-red" />
            Modifier
          </Button>
          <Button variant="danger" onClick={handleDelete}>
            <Trash2 size={18} className="mr-2" />
            Supprimer
          </Button>
        </div>
      </div>

      {/* Informations principales */}
      <div className="bg-card border border-accent/20 rounded-lg p-6 mb-6 shadow-lg shadow-accent/5">
        <div className="flex items-start justify-between mb-6">
          <div className="flex-1">
            <div className="flex items-center space-x-3 mb-2">
              <h1 className="text-3xl font-bold text-white">
                {module.code} - {module.titre}
              </h1>
              <span className={`px-3 py-1 text-sm rounded ${
                module.actif 
                  ? 'bg-accent/20 text-accent border border-accent/30' 
                  : 'bg-ringenwald-red/20 text-ringenwald-red border border-ringenwald-red/30'
              }`}>
                {module.actif ? 'Actif' : 'Inactif'}
              </span>
            </div>
            {module.description && (
              <p className="text-text-primary text-lg mt-2">{module.description}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-sm font-medium text-text-secondary mb-2">⏱️ Durée</h3>
            <p className="text-text-primary text-lg">
              {module.duree_unite === 'heures' 
                ? `${(module.duree / 60).toFixed(1)}h`
                : `${module.duree}min`
              }
            </p>
          </div>
          {module.prix !== null && module.prix !== undefined && (
            <div>
              <h3 className="text-sm font-medium text-text-secondary mb-2">💰 Prix</h3>
              <p className="text-text-primary text-lg">{module.prix}€</p>
            </div>
          )}
          {module.duree_validite && (
            <div>
              <h3 className="text-sm font-medium text-text-secondary mb-2">📅 Durée de validité</h3>
              <p className="text-text-primary text-lg">{module.duree_validite} mois</p>
            </div>
          )}
          {module.programme_pdf_url && (
            <div>
              <h3 className="text-sm font-medium text-text-secondary mb-2">📄 Programme</h3>
              <a
                href={module.programme_pdf_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:text-ringenwald-red flex items-center space-x-2"
              >
                <FileText size={18} />
                <span>Voir le programme PDF</span>
                <ExternalLink size={14} />
              </a>
            </div>
          )}
          {module.programme_ppt_url && (
            <div>
              <h3 className="text-sm font-medium text-text-secondary mb-2">📽 Support PowerPoint</h3>
              <a
                href={module.programme_ppt_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:text-ringenwald-red flex items-center space-x-2"
              >
                <FileText size={18} />
                <span>Ouvrir le PowerPoint</span>
                <ExternalLink size={14} />
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Prérequis */}
      {module.prerequis && (
        <div className="bg-card border border-accent/20 rounded-lg p-6 mb-6 shadow-lg shadow-accent/5">
          <h2 className="text-xl font-semibold text-ringenwald-red mb-4">📋 Prérequis</h2>
          <div className="bg-background border border-border rounded-lg p-4">
            <p className="text-text-primary whitespace-pre-wrap">{module.prerequis}</p>
          </div>
        </div>
      )}

      {/* Objectifs */}
      {module.objectifs && (
        <div className="bg-card border border-accent/20 rounded-lg p-6 mb-6 shadow-lg shadow-accent/5">
          <h2 className="text-xl font-semibold text-ringenwald-red mb-4">🎯 Objectifs</h2>
          <div className="bg-background border border-border rounded-lg p-4">
            <p className="text-text-primary whitespace-pre-wrap">{module.objectifs}</p>
          </div>
        </div>
      )}

      {/* Contenu */}
      {module.contenu && (
        <div className="bg-card border border-accent/20 rounded-lg p-6 mb-6 shadow-lg shadow-accent/5">
          <h2 className="text-xl font-semibold text-ringenwald-red mb-4">📚 Contenu</h2>
          <div className="bg-background border border-border rounded-lg p-4">
            <p className="text-text-primary whitespace-pre-wrap">{module.contenu}</p>
          </div>
        </div>
      )}

      {/* Sessions associées */}
      {module.sessions && module.sessions.length > 0 ? (
        <div className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg shadow-accent/5">
          <h2 className="text-xl font-semibold text-ringenwald-red mb-4">
            Sessions ({module.sessions.length})
          </h2>
          <div className="space-y-4">
            {module.sessions.map((session) => (
              <Link
                key={session.id}
                href={`/sessions/${session.id}`}
                className="block p-5 bg-background border border-border rounded-lg hover:border-ringenwald-red hover:shadow-lg transition-all"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    {session.date && (
                      <p className="text-sm text-text-secondary mb-1">
                        📅 {(() => {
                          const d = new Date(session.date)
                          const datePart = format(d, 'dd MMMM yyyy', { locale: fr })
                          const heurePart = format(d, 'HH:mm', { locale: fr })
                          return heurePart !== '00:00' ? `${datePart} à ${heurePart}` : datePart
                        })()}
                      </p>
                    )}
                    {session.client && (
                      <p className="text-sm text-text-secondary mb-1">
                        🏢 Client: {session.client}
                      </p>
                    )}
                    {session.adresse && (
                      <p className="text-sm text-text-secondary mb-1">
                        📍 Adresse: {session.adresse}
                      </p>
                    )}
                    <div className="flex items-center space-x-3 mt-2">
                      <span className={`px-2 py-1 text-xs rounded ${
                        session.statut === 'terminee' ? 'bg-ringenwald-red/20 text-ringenwald-red border border-ringenwald-red/30' :
                        session.statut === 'planifiee' ? 'bg-accent-light/20 text-accent-light border border-accent-light/30' :
                        session.statut === 'annulee' ? 'bg-ringenwald-red/20 text-ringenwald-red border border-ringenwald-red/30' :
                        'bg-card border border-border text-text-secondary'
                      }`}>
                        {session.statut}
                      </span>
                      <span className="text-xs text-text-secondary">
                        {session.places_disponibles} place{session.places_disponibles !== 1 ? 's' : ''}/{session.places_max} place{session.places_max !== 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg shadow-accent/5">
          <h2 className="text-xl font-semibold text-ringenwald-red mb-4">Sessions</h2>
          <p className="text-text-secondary">Aucune session planifiée pour ce module.</p>
        </div>
      )}

      {/* Modal de modification */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Modifier le module"
      >
        <ModuleForm
          initialData={module as ComponentProps<typeof ModuleForm>['initialData']}
          onSubmit={handleUpdate}
          onCancel={() => setIsEditModalOpen(false)}
        />
      </Modal>
    </div>
  )
}
