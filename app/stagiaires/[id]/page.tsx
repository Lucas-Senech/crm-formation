'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Edit, Trash2 } from 'lucide-react'
import Button from '@/components/Button'
import Modal from '@/components/Modal'
import StagiaireForm from '@/components/StagiaireForm'
import Link from 'next/link'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { useToast } from '@/contexts/ToastContext'
import { useConfirm } from '@/contexts/ConfirmContext'
import Spinner from '@/components/Spinner'

interface Stagiaire {
  id: string
  nom: string
  prenom: string
  entreprise?: string
  fonction: string
  notes?: string
  inscriptions?: any[]
}

export default function StagiaireDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { showToast } = useToast()
  const { confirm } = useConfirm()
  const [stagiaire, setStagiaire] = useState<Stagiaire | null>(null)
  const [loading, setLoading] = useState(true)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)


  const loadStagiaire = async () => {
    try {
      const stagiaireId = typeof params.id === 'string' ? params.id : await Promise.resolve(params.id)
      const res = await fetch(`/api/stagiaires/${stagiaireId}`)
      if (!res.ok) {
        setLoading(false)
        return
      }
      const data = await res.json()
      setStagiaire(data.stagiaire)
    } catch (error) {
      console.error('Erreur:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadStagiaire()
  }, [params.id])

  const handleEdit = () => {
    setIsEditModalOpen(true)
  }

  const handleUpdate = async (formData: any) => {
    try {
      const stagiaireId = typeof params.id === 'string' ? params.id : await Promise.resolve(params.id)
      const res = await fetch(`/api/stagiaires/${stagiaireId}`, {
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
      setStagiaire(data.stagiaire)
      setIsEditModalOpen(false)
      showToast('Stagiaire modifié.', 'success')
    } catch (error) {
      console.error('Erreur:', error)
      showToast('Erreur lors de la modification', 'error')
    }
  }

  const handleDelete = async () => {
    const ok = await confirm({
      title: 'Supprimer le stagiaire',
      message: 'Êtes-vous sûr de vouloir supprimer ce stagiaire ?',
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return

    try {
      const stagiaireId = typeof params.id === 'string' ? params.id : await Promise.resolve(params.id)
      const res = await fetch(`/api/stagiaires/${stagiaireId}`, { method: 'DELETE' })
      if (res.ok) {
        showToast('Stagiaire supprimé.', 'success')
        router.push('/stagiaires')
      } else {
        showToast('Erreur lors de la suppression', 'error')
      }
    } catch (error) {
      console.error('Erreur:', error)
      showToast('Erreur lors de la suppression', 'error')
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

  if (!stagiaire) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center text-ringenwald-red">Stagiaire non trouvé</div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <Link href="/stagiaires">
          <Button variant="outline">
            <ArrowLeft size={18} className="mr-2 text-ringenwald-red" />
            Retour
          </Button>
        </Link>
        <div className="flex space-x-3">
          <Button variant="outline" onClick={handleEdit}>
            <Edit size={18} className="mr-2 text-ringenwald-red" />
            Modifier
          </Button>
          <Button variant="danger" onClick={handleDelete}>
            <Trash2 size={18} className="mr-2" />
            Supprimer
          </Button>
        </div>
      </div>

      <div className="bg-card border border-accent/20 rounded-lg p-6 mb-6 shadow-lg shadow-accent/5">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">
              {stagiaire.prenom} {stagiaire.nom}
            </h1>
            {stagiaire.entreprise && (
              <p className="text-text-secondary">{stagiaire.entreprise}</p>
            )}
          </div>
          {stagiaire.inscriptions && stagiaire.inscriptions.length > 0 && (
            <div className="text-right">
              <p className="text-2xl font-bold text-ringenwald-red">{stagiaire.inscriptions.length}</p>
              <p className="text-sm text-text-secondary">Inscription{stagiaire.inscriptions.length > 1 ? 's' : ''}</p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {stagiaire.entreprise && (
            <div>
              <h3 className="text-sm font-medium text-text-secondary mb-2">🏢 Entreprise</h3>
              <p className="text-text-primary text-lg">{stagiaire.entreprise}</p>
            </div>
          )}
          <div>
            <h3 className="text-sm font-medium text-text-secondary mb-2">💼 Fonction</h3>
            <p className="text-text-primary text-lg">{stagiaire.fonction}</p>
          </div>
          {stagiaire.notes && (
            <div className="md:col-span-2">
              <h3 className="text-sm font-medium text-text-secondary mb-2">📝 Notes</h3>
              <div className="bg-background border border-border rounded-lg p-4">
                <p className="text-text-primary whitespace-pre-wrap">{stagiaire.notes}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Inscriptions */}
      {stagiaire.inscriptions && stagiaire.inscriptions.length > 0 ? (
        <div className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg shadow-accent/5">
          <h2 className="text-xl font-semibold text-ringenwald-red mb-4">
            Inscriptions ({stagiaire.inscriptions.length})
          </h2>
          <div className="space-y-4">
            {stagiaire.inscriptions.map((inscription: any) => (
              <Link
                key={inscription.id}
                href={`/sessions/${inscription.sessions?.id}`}
                className="block p-5 bg-background border border-border rounded-lg hover:border-ringenwald-red hover:shadow-lg transition-all"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <p className="font-semibold text-lg text-text-primary">
                        {inscription.sessions?.modules?.code} - {inscription.sessions?.modules?.titre}
                      </p>
                      <span className={`px-2 py-1 text-xs rounded ${
                        inscription.statut === 'confirme' ? 'bg-accent/20 text-accent border border-accent/30' :
                        inscription.statut === 'inscrit' ? 'bg-accent-light/20 text-accent-light border border-accent-light/30' :
                        inscription.statut === 'annule' ? 'bg-ringenwald-red/20 text-ringenwald-red border border-ringenwald-red/30' :
                        'bg-card border border-border text-text-secondary'
                      }`}>
                        {inscription.statut}
                      </span>
                    </div>
                    {inscription.sessions?.date && (
                      <p className="text-sm text-text-secondary mb-1">
                        📅 {format(new Date(inscription.sessions.date), 'dd MMMM yyyy à HH:mm', { locale: fr })}
                      </p>
                    )}
                    {inscription.sessions?.client && (
                      <p className="text-sm text-text-secondary mb-1">
                        🏢 Client: {inscription.sessions.client}
                      </p>
                    )}
                    {inscription.sessions?.adresse && (
                      <p className="text-sm text-text-secondary mb-1">
                        📍 Adresse: {inscription.sessions.adresse}
                      </p>
                    )}
                    {inscription.sessions?.modules?.duree && (
                      <p className="text-sm text-text-secondary mb-1">
                        ⏱️ Durée: {inscription.sessions.modules.duree}h
                      </p>
                    )}
                    {inscription.date_fin_validite && (
                      <p className="text-sm text-ringenwald-red mb-1">
                        ⚠️ Valide jusqu'au {format(new Date(inscription.date_fin_validite), 'dd MMMM yyyy', { locale: fr })}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-3 mt-3">
                      <span className={`text-xs px-2 py-1 rounded ${
                        inscription.presence_confirmee 
                          ? 'bg-accent/20 text-accent border border-accent/30' 
                          : 'bg-card border border-border text-text-secondary'
                      }`}>
                        {inscription.presence_confirmee ? '✓ Présent' : '✗ Absent'}
                      </span>
                      {inscription.attestation_delivree && (
                        <span className="text-xs px-2 py-1 rounded bg-accent/20 text-accent border border-accent/30">
                          📄 Attestation délivrée
                        </span>
                      )}
                    </div>
                    <div className="mt-3 pt-3 border-t border-border">
                      <p className="text-xs text-text-secondary">
                        Inscrit le {inscription.date_inscription && format(new Date(inscription.date_inscription), 'dd MMMM yyyy', { locale: fr })}
                        {inscription.date_presence && (
                          <span className="ml-3">
                            | Présent le {format(new Date(inscription.date_presence), 'dd MMMM yyyy', { locale: fr })}
                          </span>
                        )}
                        {inscription.date_attestation && (
                          <span className="ml-3">
                            | Attestation le {format(new Date(inscription.date_attestation), 'dd MMMM yyyy', { locale: fr })}
                          </span>
                        )}
                      </p>
                      {inscription.commentaire && (
                        <p className="text-xs text-text-secondary mt-2 italic">
                          💬 "{inscription.commentaire}"
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg shadow-accent/5">
          <h2 className="text-xl font-semibold text-ringenwald-red mb-4">Inscriptions</h2>
          <p className="text-text-secondary">Aucune inscription pour ce stagiaire.</p>
        </div>
      )}

      {/* Attestations */}
      {stagiaire.inscriptions && stagiaire.inscriptions.filter((insc: any) => insc.attestation_delivree).length > 0 ? (
        <div className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg shadow-accent/5">
          <h2 className="text-xl font-semibold text-ringenwald-red mb-4">
            📄 Attestations ({stagiaire.inscriptions.filter((insc: any) => insc.attestation_delivree).length})
          </h2>
          <div className="space-y-4">
            {stagiaire.inscriptions
              .filter((inscription: any) => inscription.attestation_delivree)
              .map((inscription: any) => (
                <div
                  key={inscription.id}
                  className="p-4 sm:p-5 bg-background border border-accent/30 rounded-lg hover:border-accent transition-all"
                >
                  {/* Infos formation */}
                  <div className="mb-4">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <p className="font-semibold text-base sm:text-lg text-text-primary">
                        {inscription.sessions?.modules?.code} - {inscription.sessions?.modules?.titre}
                      </p>
                      <span className="px-2 py-1 text-xs rounded bg-accent/20 text-accent border border-accent/30 shrink-0">
                        📄 Attestation délivrée
                      </span>
                    </div>
                    {inscription.sessions?.date && (
                      <p className="text-sm text-text-secondary mb-1">
                        📅 Formation suivie le {format(new Date(inscription.sessions.date), 'dd MMMM yyyy à HH:mm', { locale: fr })}
                      </p>
                    )}
                    {inscription.date_attestation && (
                      <p className="text-sm text-text-secondary mb-1">
                        📆 Délivrée le {format(new Date(inscription.date_attestation), 'dd MMMM yyyy', { locale: fr })}
                      </p>
                    )}
                    {inscription.date_fin_validite && (
                      <p className="text-sm text-ringenwald-red mb-1">
                        ⚠️ Valide jusqu&apos;au {format(new Date(inscription.date_fin_validite), 'dd MMMM yyyy', { locale: fr })}
                      </p>
                    )}
                    {inscription.sessions?.client && (
                      <p className="text-sm text-text-secondary mb-1 truncate" title={inscription.sessions.client}>
                        🏢 {inscription.sessions.client}
                      </p>
                    )}
                    {inscription.sessions?.adresse && (
                      <p className="text-sm text-text-secondary truncate" title={inscription.sessions.adresse}>
                        📍 {inscription.sessions.adresse}
                      </p>
                    )}
                  </div>

                  {/* Bouton télécharger : pleine largeur sur mobile, aligné à droite sur desktop */}
                  {inscription.attestation_url && (
                    <div className="flex flex-col sm:flex-row sm:justify-end gap-2">
                      <a
                        href={inscription.attestation_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center px-4 py-3 sm:py-2 bg-accent hover:bg-accent-hover text-white rounded-lg transition-colors font-medium text-sm whitespace-nowrap"
                      >
                        <span className="mr-2" aria-hidden>⬇️</span>
                        Télécharger l&apos;attestation PDF
                      </a>
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>
      ) : (
        <div className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg shadow-accent/5">
          <h2 className="text-xl font-semibold text-ringenwald-red mb-4">📄 Attestations</h2>
          <p className="text-text-secondary">Aucune attestation délivrée pour ce stagiaire.</p>
        </div>
      )}

      {/* Modal de modification */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Modifier le stagiaire"
      >
        <StagiaireForm
          initialData={stagiaire}
          onSubmit={handleUpdate}
          onCancel={() => setIsEditModalOpen(false)}
        />
      </Modal>
    </div>
  )
}
