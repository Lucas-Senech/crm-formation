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
import { formatModuleDureeShort } from '@/lib/moduleUtils'
import { getRouteParamId } from '@/lib/routeParams'

const lightPanel =
  'bg-card border border-border rounded-xl p-6 shadow-card'
const lightInner = 'bg-background border border-border rounded-lg'

interface Stagiaire {
  id: string
  nom: string
  prenom: string
  email: string
  date_naissance?: string
  sexe?: string
  telephone?: string
  niveau_etude?: string
  entreprise?: string
  fonction: string
  notes?: string
  inscriptions?: any[]
}

export default function StagiaireDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [stagiaire, setStagiaire] = useState<Stagiaire | null>(null)
  const [loading, setLoading] = useState(true)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)


  const loadStagiaire = async () => {
    try {
      const stagiaireId = getRouteParamId(params.id)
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
      const stagiaireId = getRouteParamId(params.id)
      const res = await fetch(`/api/stagiaires/${stagiaireId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      if (!res.ok) {
        const error = await res.json()
        alert(error.error || 'Erreur lors de la modification')
        return
      }

      const data = await res.json()
      setStagiaire(data.stagiaire)
      setIsEditModalOpen(false)
    } catch (error) {
      console.error('Erreur:', error)
      alert('Erreur lors de la modification')
    }
  }

  const handleDelete = async () => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce stagiaire ?')) return

    try {
      const stagiaireId = getRouteParamId(params.id)
      const res = await fetch(`/api/stagiaires/${stagiaireId}`, { method: 'DELETE' })
      if (res.ok) {
        router.push('/stagiaires')
      } else {
        alert('Erreur lors de la suppression')
      }
    } catch (error) {
      console.error('Erreur:', error)
      alert('Erreur lors de la suppression')
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center text-text-secondary">Chargement...</div>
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

      <div className={`${lightPanel} mb-6`}>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-text-primary mb-2">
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
          <div>
            <h3 className="text-sm font-medium text-text-secondary mb-2">📧 Email</h3>
            <p className="text-text-primary text-lg">{stagiaire.email}</p>
          </div>
          {stagiaire.telephone && (
            <div>
              <h3 className="text-sm font-medium text-text-secondary mb-2">📞 Téléphone</h3>
              <p className="text-text-primary text-lg">{stagiaire.telephone}</p>
            </div>
          )}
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
          {stagiaire.date_naissance && (
            <div>
              <h3 className="text-sm font-medium text-text-secondary mb-2">🎂 Date de naissance</h3>
              <p className="text-text-primary">
                {format(new Date(stagiaire.date_naissance), 'dd MMMM yyyy', { locale: fr })}
              </p>
            </div>
          )}
          {stagiaire.sexe && (
            <div>
              <h3 className="text-sm font-medium text-text-secondary mb-2">👤 Sexe</h3>
              <p className="text-text-primary">{stagiaire.sexe}</p>
            </div>
          )}
          {stagiaire.niveau_etude && (
            <div>
              <h3 className="text-sm font-medium text-text-secondary mb-2">🎓 Niveau d'étude</h3>
              <p className="text-text-primary">{stagiaire.niveau_etude}</p>
            </div>
          )}
          {stagiaire.notes && (
            <div className="md:col-span-2">
              <h3 className="text-sm font-medium text-text-secondary mb-2">📝 Notes</h3>
              <div className={`${lightInner} p-4`}>
                <p className="text-text-primary whitespace-pre-wrap">{stagiaire.notes}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Inscriptions */}
      {stagiaire.inscriptions && stagiaire.inscriptions.length > 0 ? (
        <div className={`${lightPanel} mb-6`}>
          <h2 className="text-xl font-semibold text-ringenwald-red mb-4">
            Inscriptions ({stagiaire.inscriptions.length})
          </h2>
          <div className="space-y-4">
            {stagiaire.inscriptions.map((inscription: any) => (
              <Link
                key={inscription.id}
                href={`/sessions/${inscription.sessions?.id}`}
                className={`block p-5 ${lightInner} hover:border-ringenwald-red hover:shadow-md transition-all`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <p className="font-semibold text-lg text-text-primary">
                        {inscription.sessions?.modules?.code} - {inscription.sessions?.modules?.titre}
                      </p>
                      <span className={`px-2 py-1 text-xs rounded ${
                        inscription.statut === 'confirme' ? 'bg-accent/15 text-accent border border-accent/30' :
                        inscription.statut === 'inscrit' ? 'bg-sky-50 text-sky-700 border border-sky-200' :
                        inscription.statut === 'annule' ? 'bg-red-50 text-ringenwald-red border border-red-200' :
                        'bg-background border border-border text-text-secondary'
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
                        ⏱️ Durée: {formatModuleDureeShort(
                          inscription.sessions.modules.duree,
                          inscription.sessions.modules.duree_unite
                        )}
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
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                          : 'bg-background border border-border text-text-secondary'
                      }`}>
                        {inscription.presence_confirmee ? '✓ Présent' : '✗ Absent'}
                      </span>
                      {inscription.attestation_delivree && (
                        <span className="text-xs px-2 py-1 rounded bg-accent/10 text-accent border border-accent/25">
                          📄 Attestation délivrée
                        </span>
                      )}
                      {inscription.evaluation && (
                        <span className="text-xs px-2 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200">
                          ⭐ Note: {inscription.evaluation}/10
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
        <div className={`${lightPanel} mb-6`}>
          <h2 className="text-xl font-semibold text-ringenwald-red mb-4">Inscriptions</h2>
          <p className="text-text-secondary">Aucune inscription pour ce stagiaire.</p>
        </div>
      )}

      {/* Attestations */}
      {stagiaire.inscriptions && stagiaire.inscriptions.filter((insc: any) => insc.attestation_delivree).length > 0 ? (
        <div className={lightPanel}>
          <h2 className="text-xl font-semibold text-ringenwald-red mb-4">
            📄 Attestations ({stagiaire.inscriptions.filter((insc: any) => insc.attestation_delivree).length})
          </h2>
          <div className="space-y-4">
            {stagiaire.inscriptions
              .filter((inscription: any) => inscription.attestation_delivree)
              .map((inscription: any) => (
                <div
                  key={inscription.id}
                  className={`p-5 ${lightInner} hover:border-accent transition-all`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-2">
                        <p className="font-semibold text-lg text-text-primary">
                          {inscription.sessions?.modules?.code} - {inscription.sessions?.modules?.titre}
                        </p>
                        <span className="px-2 py-1 text-xs rounded bg-accent/10 text-accent border border-accent/25">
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
                          📆 Attestation délivrée le {format(new Date(inscription.date_attestation), 'dd MMMM yyyy', { locale: fr })}
                        </p>
                      )}
                      {inscription.date_fin_validite && (
                        <p className="text-sm text-ringenwald-red mb-1">
                          ⚠️ Valide jusqu'au {format(new Date(inscription.date_fin_validite), 'dd MMMM yyyy', { locale: fr })}
                        </p>
                      )}
                      {inscription.sessions?.client && (
                        <p className="text-sm text-text-secondary mb-1">
                          🏢 Client: {inscription.sessions.client}
                        </p>
                      )}
                      {inscription.sessions?.adresse && (
                        <p className="text-sm text-text-secondary mb-1">
                          📍 Lieu: {inscription.sessions.adresse}
                        </p>
                      )}
                    </div>
                    {inscription.attestation_url && (
                      <div className="ml-4">
                        <a
                          href={inscription.attestation_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center px-4 py-2 bg-accent hover:bg-accent-hover text-white rounded-lg transition-colors"
                        >
                          <span className="mr-2">⬇️</span>
                          Télécharger
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      ) : (
        <div className={lightPanel}>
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
