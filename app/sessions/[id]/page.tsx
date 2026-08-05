'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Edit, Trash2, Download, Upload, Search, UserPlus, X, UserMinus, FileSpreadsheet, QrCode, Calendar, MapPin, User, Users, CheckCircle2, Circle, FileCheck } from 'lucide-react'
import Button from '@/components/Button'
import Modal from '@/components/Modal'
import SessionForm from '@/components/SessionForm'
import ImportCSVToSessionModal from '@/components/ImportCSVToSessionModal'
import QuestionnaireQrModal from '@/components/QuestionnaireQrModal'
import Link from 'next/link'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { getRouteParamId } from '@/lib/routeParams'
import { formatSessionStatut } from '@/lib/labels'
import {
  clampSessionPlaces,
  countOccupiedInscriptions,
  getPlacesRestantes,
  SESSION_MAX_PLACES,
} from '@/lib/sessionConstants'

const panel = 'bg-card border border-accent/20 rounded-xl p-6 shadow-lg shadow-accent/5'
const inner = 'bg-background border border-border rounded-lg'

function getStatutColor(statut: string) {
  switch (statut) {
    case 'planifiee':
      return 'bg-accent/15 text-accent border border-accent/30'
    case 'en_cours':
      return 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
    case 'terminee':
      return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
    case 'annulee':
      return 'bg-ringenwald-red/15 text-ringenwald-red border border-ringenwald-red/30'
    default:
      return 'bg-card border border-border text-text-secondary'
  }
}

interface Session {
  id: string
  date: string
  client: string
  adresse: string
  places_disponibles: number
  places_max: number
  statut: string
  notes?: string
  module_id?: string
  formateur_id?: string
  modules?: {
    id: string
    titre: string
    code: string
    programme_ppt_url?: string
  }
  formateurs?: {
    id: string
    nom: string
    prenom: string
  }
  inscriptions?: Array<{
    id: string
    statut: string
    presence_confirmee: boolean
    attestation_delivree: boolean
    questionnaire_submitted_at?: string | null
    evaluation?: number | null
    stagiaires?: {
      nom: string
      prenom: string
      email: string
    }
  }>
}

interface Stagiaire {
  id: string
  nom: string
  prenom: string
  email: string
  entreprise?: string
  telephone?: string
}

export default function SessionDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [presences, setPresences] = useState<Record<string, boolean>>({})
  const [downloadingAttestations, setDownloadingAttestations] = useState(false)
  
  // États pour l'ajout de stagiaires
  const [showAddStagiaire, setShowAddStagiaire] = useState(false)
  const [searchStagiaire, setSearchStagiaire] = useState('')
  const [searchEntreprise, setSearchEntreprise] = useState('')
  const [stagiaires, setStagiaires] = useState<Stagiaire[]>([])
  const [selectedStagiaires, setSelectedStagiaires] = useState<Stagiaire[]>([])
  const [addingStagiaire, setAddingStagiaire] = useState<string | null>(null)
  const [addingMultiple, setAddingMultiple] = useState(false)
  
  // États pour la modification
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [modules, setModules] = useState<Array<{ id: string; titre: string; code: string }>>([])
  const [isImportCSVOpen, setIsImportCSVOpen] = useState(false)
  const [isQrModalOpen, setIsQrModalOpen] = useState(false)

  const loadSession = async (sessionIdOverride?: string) => {
    // Utiliser l'ID fourni ou résoudre params.id
    let sessionId: string
    if (sessionIdOverride) {
      sessionId = sessionIdOverride
    } else {
      sessionId = getRouteParamId(params.id)
    }
    
    if (!sessionId) {
      console.error('ID de session manquant')
      setLoading(false)
      return null
    }
    
    setLoading(true)
    try {
      const res = await fetch(`/api/sessions/${sessionId}`)
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: 'Erreur lors du chargement' }))
        console.error('Erreur API:', errorData.error)
        setLoading(false)
        // Ne pas mettre session à null si c'est juste un rechargement
        if (!session) {
          setSession(null)
        }
        return null
      }
      const data = await res.json()
      if (data.error || !data.session) {
        console.error('Erreur API:', data.error || 'Session non trouvée')
        setLoading(false)
        if (!session) {
          setSession(null)
        }
        return null
      }
      setSession(data.session)
      if (data.session?.inscriptions) {
        const presencesMap: Record<string, boolean> = {}
        data.session.inscriptions.forEach((inscription: any) => {
          presencesMap[inscription.id] = inscription.presence_confirmee || false
        })
        setPresences(presencesMap)
      }
      setLoading(false)
      return data.session // Retourner la session pour utilisation immédiate
    } catch (error) {
      console.error('Erreur:', error)
      setLoading(false)
      if (!session) {
        setSession(null)
      }
      return null
    }
  }

  useEffect(() => {
    const loadSessionAsync = async () => {
      const sessionId = getRouteParamId(params.id)
      if (sessionId) {
        await loadSession(sessionId)
      }
    }
    loadSessionAsync()
  }, [params.id])

  useEffect(() => {
    // Charger les modules pour le formulaire de modification
    fetch('/api/modules')
      .then(res => res.json())
      .then(data => setModules(data.modules || []))
      .catch(console.error)
  }, [])

  // Recherche de stagiaires
  useEffect(() => {
    if (!showAddStagiaire) {
      setStagiaires([])
      setSelectedStagiaires([])
      return
    }

    const timeoutId = setTimeout(() => {
      if (searchStagiaire.length >= 2 || searchEntreprise.length >= 2) {
        const params = new URLSearchParams()
        if (searchStagiaire.trim()) params.append('search', searchStagiaire.trim())
        if (searchEntreprise.trim()) params.append('entreprise', searchEntreprise.trim())

        if (params.toString()) {
          fetch(`/api/stagiaires?${params}`)
            .then(res => res.json())
            .then(data => {
              // Filtrer les stagiaires déjà inscrits avec les inscriptions actuelles
              const inscritsIds = session?.inscriptions?.map((i: any) => i.stagiaires?.id) || []
              const filtered = (data.stagiaires || []).filter(
                (s: Stagiaire) => !inscritsIds.includes(s.id)
              )
              setStagiaires(filtered)
            })
            .catch(error => {
              console.error('Erreur recherche stagiaires:', error)
              setStagiaires([])
            })
        } else {
          setStagiaires([])
        }
      } else {
        setStagiaires([])
      }
    }, 300)

    return () => clearTimeout(timeoutId)
  }, [searchStagiaire, searchEntreprise, showAddStagiaire, session?.inscriptions?.length])

  // Mettre à jour la liste des stagiaires quand les inscriptions changent (après suppression/ajout)
  useEffect(() => {
    if (showAddStagiaire && stagiaires.length > 0 && session?.inscriptions) {
      // Re-filtrer la liste actuelle avec les nouvelles inscriptions
      const inscritsIds = session.inscriptions.map((i: any) => i.stagiaires?.id) || []
      setStagiaires(prev => prev.filter(
        (s: Stagiaire) => !inscritsIds.includes(s.id)
      ))
    }
  }, [session?.inscriptions?.length, showAddStagiaire])

  const handleToggleStagiaire = (stagiaire: Stagiaire) => {
    const isSelected = selectedStagiaires.find((s) => s.id === stagiaire.id)
    if (isSelected) {
      setSelectedStagiaires((prev) => prev.filter((s) => s.id !== stagiaire.id))
      return
    }

    if (!session) return

    const slotsForSelection = getPlacesRestantes(session) - selectedStagiaires.length
    if (slotsForSelection <= 0) {
      alert(`Limite atteinte : ${SESSION_MAX_PLACES} stagiaires maximum par session.`)
      return
    }

    setSelectedStagiaires((prev) => [...prev, stagiaire])
  }

  const addStagiairesToSelection = (candidates: Stagiaire[]) => {
    if (!session) return

    const slotsForSelection = getPlacesRestantes(session) - selectedStagiaires.length
    if (slotsForSelection <= 0) {
      alert(`Limite atteinte : ${SESSION_MAX_PLACES} stagiaires maximum par session.`)
      return
    }

    const newSelected = candidates
      .filter((s) => !selectedStagiaires.find((sel) => sel.id === s.id))
      .slice(0, slotsForSelection)

    if (newSelected.length === 0) return

    const availableCount = candidates.filter(
      (s) => !selectedStagiaires.find((sel) => sel.id === s.id)
    ).length
    if (newSelected.length < availableCount) {
      alert(
        `Sélection limitée à ${newSelected.length} place(s) restante(s) sur ${clampSessionPlaces(session.places_max)}.`
      )
    }

    setSelectedStagiaires((prev) => [...prev, ...newSelected])
  }

  const handleSelectAllFromList = () => {
    addStagiairesToSelection(stagiaires)
  }

  const handleSelectByEntreprise = () => {
    if (!searchEntreprise.trim()) return

    const entrepriseLower = searchEntreprise.toLowerCase().trim()
    const stagiairesEntreprise = stagiaires.filter((s) =>
      s.entreprise?.toLowerCase().includes(entrepriseLower)
    )
    addStagiairesToSelection(stagiairesEntreprise)
  }

  // Extraire les entreprises uniques de la liste actuelle
  const entreprisesUniques = Array.from(
    new Set(stagiaires.map(s => s.entreprise).filter((e): e is string => Boolean(e)))
  ).sort()

  const handleAddInscription = async (stagiaireId: string) => {
    // Résoudre params.id
    const currentSessionId = getRouteParamId(params.id)
    
    if (!currentSessionId || addingStagiaire) return

    if (session && getPlacesRestantes(session) <= 0) {
      alert(`Aucune place disponible (${clampSessionPlaces(session.places_max)} stagiaires maximum).`)
      return
    }
    
    setAddingStagiaire(stagiaireId)
    try {
      const res = await fetch('/api/inscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stagiaire_id: stagiaireId,
          session_id: currentSessionId,
          statut: 'inscrit',
        }),
      })

      if (!res.ok) {
        const error = await res.json()
        alert(error.error || 'Erreur lors de l\'inscription')
        return
      }

      // Recharger la session pour afficher le nouveau stagiaire
      const updatedSession = await loadSession(currentSessionId)
      
      if (!updatedSession) {
        console.error('Erreur lors du rechargement de la session')
        if (!session) {
          alert('Erreur lors du rechargement de la session')
        }
        return
      }
      
      // Retirer le stagiaire de la liste de recherche et de la sélection
      setStagiaires(prev => prev.filter(s => s.id !== stagiaireId))
      setSelectedStagiaires(prev => prev.filter(s => s.id !== stagiaireId))
    } catch (error) {
      console.error('Erreur:', error)
      alert('Erreur lors de l\'inscription')
    } finally {
      setAddingStagiaire(null)
    }
  }

  const handleAddMultipleInscriptions = async () => {
    // Résoudre params.id
    const currentSessionId = getRouteParamId(params.id)
    
    if (!currentSessionId || addingMultiple || selectedStagiaires.length === 0) return
    
    // Vérifier les places disponibles avant d'inscrire
    if (session && getPlacesRestantes(session) < selectedStagiaires.length) {
      alert(
        `Places insuffisantes : ${getPlacesRestantes(session)} disponible(s) pour ${selectedStagiaires.length} stagiaire(s).`
      )
      return
    }
    
    setAddingMultiple(true)
    try {
      // Inscrire les stagiaires un par un pour éviter les problèmes de concurrence
      const results = []
      const errors: string[] = []
      
      for (const stagiaire of selectedStagiaires) {
        try {
          const res = await fetch('/api/inscriptions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              stagiaire_id: stagiaire.id,
              session_id: currentSessionId,
              statut: 'inscrit',
            }),
          })
          
          if (!res.ok) {
            const error = await res.json()
            errors.push(`${stagiaire.prenom} ${stagiaire.nom}: ${error.error || 'Erreur inscription'}`)
            continue
          }
          
          await res.json()
          results.push({ success: true, stagiaire })
        } catch (error: any) {
          errors.push(`${stagiaire.prenom} ${stagiaire.nom}: ${error.message || 'Erreur inscription'}`)
        }
      }

      const succeeded = results.length
      const failed = errors.length

      // Recharger la session
      const updatedSession = await loadSession(currentSessionId)
      
      if (!updatedSession) {
        console.error('Erreur lors du rechargement de la session')
        // Ne pas bloquer si la session existe déjà
      }
      
      // Nettoyer les listes des stagiaires inscrits avec succès
      const succeededIds = results.map(r => r.stagiaire.id)
      setStagiaires(prev => prev.filter(s => !succeededIds.includes(s.id)))
      setSelectedStagiaires(prev => prev.filter(s => !succeededIds.includes(s.id)))

      // Afficher les résultats
      if (failed > 0 && succeeded > 0) {
        alert(`${succeeded} stagiaire(s) inscrit(s) avec succès.\n\nErreurs:\n${errors.join('\n')}`)
      } else if (failed > 0) {
        alert(`Aucun stagiaire n'a pu être inscrit.\n\nErreurs:\n${errors.join('\n')}`)
      } else {
        alert(`${succeeded} stagiaire(s) inscrit(s) avec succès !`)
      }
    } catch (error) {
      console.error('Erreur:', error)
      alert('Erreur lors de l\'inscription multiple')
    } finally {
      setAddingMultiple(false)
    }
  }

  const handlePresenceChange = async (inscriptionId: string, present: boolean) => {
    setPresences(prev => ({ ...prev, [inscriptionId]: present }))

    try {
      const currentSessionId = getRouteParamId(params.id)
      await fetch(`/api/sessions/${currentSessionId}/presences`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          presences: [{ inscription_id: inscriptionId, present }],
        }),
      })
    } catch (error) {
      console.error('Erreur mise à jour présence:', error)
      setPresences(prev => ({ ...prev, [inscriptionId]: !present }))
    }
  }

  const handleGenerateEmargement = async () => {
    const currentSessionId = getRouteParamId(params.id)
    window.open(`/api/sessions/${currentSessionId}/emargement`, '_blank')
  }

  const handleDownloadAllAttestations = async () => {
    const currentSessionId = getRouteParamId(params.id)
    setDownloadingAttestations(true)

    try {
      const res = await fetch(`/api/sessions/${currentSessionId}/attestations`)

      if (!res.ok) {
        const error = await res.json()
        alert(error.error || 'Erreur lors du téléchargement des attestations')
        return
      }

      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      const disposition = res.headers.get('Content-Disposition')
      const filenameMatch = disposition?.match(/filename="(.+)"/)
      link.download = filenameMatch?.[1] || 'attestations.pdf'
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)

      await loadSession(currentSessionId)
    } catch (error) {
      console.error('Erreur téléchargement attestations:', error)
      alert('Erreur lors du téléchargement des attestations')
    } finally {
      setDownloadingAttestations(false)
    }
  }

  const handleGenerateAttestation = async (inscriptionId: string) => {
    try {
      const res = await fetch(`/api/inscriptions/${inscriptionId}/attestation`, {
        method: 'POST',
      })

      if (!res.ok) {
        const error = await res.json()
        alert(error.error || 'Erreur lors de la génération de l\'attestation')
        return
      }

      alert('Attestation générée avec succès !')
      const currentSessionId = getRouteParamId(params.id)
      await loadSession(currentSessionId)
    } catch (error) {
      console.error('Erreur génération attestation:', error)
      alert('Erreur lors de la génération de l\'attestation')
    }
  }

  const handleUploadAttestation = async (inscriptionId: string, file: File) => {
    const formData = new FormData()
    formData.append('file', file)

    try {
      const res = await fetch(`/api/inscriptions/${inscriptionId}/upload`, {
        method: 'POST',
        body: formData,
      })

      if (!res.ok) {
        const error = await res.json()
        alert(error.error || 'Erreur lors de l\'upload')
        return
      }

      window.location.reload()
    } catch (error) {
      console.error('Erreur upload:', error)
      alert('Erreur lors de l\'upload')
    }
  }

  const handleEdit = () => {
    setIsEditModalOpen(true)
  }

  const handleUpdateSession = async (formData: any) => {
    if (!session) return

    try {
      const currentSessionId = session.id || (getRouteParamId(params.id))
      const res = await fetch(`/api/sessions/${currentSessionId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      if (!res.ok) {
        const error = await res.json()
        alert(error.error || 'Erreur lors de la modification')
        return
      }

      setIsEditModalOpen(false)
      await loadSession(currentSessionId)
    } catch (error) {
      console.error('Erreur:', error)
      alert('Erreur lors de la modification')
    }
  }

  const handleDeleteSession = async () => {
    if (!session) return

    if (!confirm('Êtes-vous sûr de vouloir supprimer cette session ? Cette action est irréversible et supprimera toutes les inscriptions associées.')) {
      return
    }

    try {
      const currentSessionId = session.id || (getRouteParamId(params.id))
      const res = await fetch(`/api/sessions/${currentSessionId}`, {
        method: 'DELETE',
      })

      if (!res.ok) {
        const error = await res.json()
        alert(error.error || 'Erreur lors de la suppression')
        return
      }

      router.push('/sessions')
    } catch (error) {
      console.error('Erreur:', error)
      alert('Erreur lors de la suppression')
    }
  }

  const handleDeleteInscription = async (inscriptionId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir retirer ce stagiaire de cette session ?')) {
      return
    }

    try {
      const res = await fetch(`/api/inscriptions/${inscriptionId}`, {
        method: 'DELETE',
      })

      if (!res.ok) {
        const error = await res.json()
        alert(error.error || 'Erreur lors de la suppression')
        return
      }

      // Recharger la session pour mettre à jour les inscriptions
      // Utiliser l'ID de session actuel
      const currentSessionId = getRouteParamId(params.id)
      const updatedSession = await loadSession(currentSessionId)
      
      if (!updatedSession) {
        console.error('Erreur lors du rechargement de la session')
        // Ne pas afficher d'alerte si la session existe déjà, juste logger l'erreur
        if (!session) {
          alert('Erreur lors du rechargement de la session')
        }
        return
      }
      
      // Recharger la liste des stagiaires avec les inscriptions mises à jour
      if (showAddStagiaire) {
        // Si on avait des résultats de recherche, les recharger
        if (searchStagiaire.length >= 2 || searchEntreprise.length >= 2) {
          const searchParams = new URLSearchParams()
          if (searchStagiaire.trim()) searchParams.append('search', searchStagiaire.trim())
          if (searchEntreprise.trim()) searchParams.append('entreprise', searchEntreprise.trim())
          
          if (searchParams.toString()) {
            fetch(`/api/stagiaires?${searchParams}`)
              .then(res => res.json())
              .then(data => {
                const inscritsIds = updatedSession.inscriptions?.map((i: any) => i.stagiaires?.id) || []
                const filtered = (data.stagiaires || []).filter(
                  (s: Stagiaire) => !inscritsIds.includes(s.id)
                )
                setStagiaires(filtered)
              })
              .catch(console.error)
          }
        } else if (stagiaires.length > 0) {
          // Si on avait chargé tous les stagiaires, les recharger
          fetch('/api/stagiaires')
            .then(res => res.json())
            .then(data => {
              const inscritsIds = updatedSession.inscriptions?.map((i: any) => i.stagiaires?.id) || []
              const filtered = (data.stagiaires || []).filter(
                (s: Stagiaire) => !inscritsIds.includes(s.id)
              )
              setStagiaires(filtered)
            })
            .catch(console.error)
        }
      }
    } catch (error) {
      console.error('Erreur:', error)
      alert('Erreur lors de la suppression')
    }
  }

  const handleFinishSession = async () => {
    if (!session) return

    if (!confirm('Confirmer la clôture de cette formation ? Le statut passera à "terminée".')) {
      return
    }

    try {
      const currentSessionId = session.id || (getRouteParamId(params.id))
      const body = {
        module_id: session.module_id || session.modules?.id || '',
        date: session.date,
        client: session.client,
        adresse: session.adresse,
        formateur_id: session.formateur_id || session.formateurs?.id || '',
        places_max: session.places_max,
        statut: 'terminee',
        notes: session.notes || '',
      }

      const res = await fetch(`/api/sessions/${currentSessionId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const error = await res.json()
        alert(error.error || 'Erreur lors de la clôture de la session')
        return
      }

      await loadSession(currentSessionId)
      alert('Session terminée avec succès.')
    } catch (error) {
      console.error('Erreur clôture session:', error)
      alert('Erreur lors de la clôture de la session')
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="text-center text-text-secondary">Chargement...</div>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="text-center text-ringenwald-red">Session non trouvée</div>
      </div>
    )
  }

  const presentCount = (session.inscriptions || []).filter(
    (inscription) => presences[inscription.id] ?? inscription.presence_confirmee
  ).length

  const placesMax = clampSessionPlaces(session.places_max)
  const inscriptionsActives = countOccupiedInscriptions(session.inscriptions)
  const placesRestantes = getPlacesRestantes(session)
  const sessionComplet = placesRestantes <= 0
  const sessionTerminee = session.statut === 'terminee' || session.statut === 'annulee'
  const inscriptionOuverte = !sessionTerminee && !sessionComplet
  const retoursQuestionnaireCount =
    (session as { questionnaireResponseCount?: number }).questionnaireResponseCount ?? 0
  const retoursQuestionnaireTotal =
    (session as { questionnaireInscriptionsCount?: number }).questionnaireInscriptionsCount ??
    session.inscriptions?.filter((i) => ['inscrit', 'confirme'].includes(i.statut ?? '')).length ??
    0

  const attestationCount = (session.inscriptions || []).filter((i) => i.attestation_delivree).length

  const inscriptionsTriees = [...(session.inscriptions || [])].sort((a, b) => {
    const nomA = `${a.stagiaires?.nom ?? ''} ${a.stagiaires?.prenom ?? ''}`.trim()
    const nomB = `${b.stagiaires?.nom ?? ''} ${b.stagiaires?.prenom ?? ''}`.trim()
    return nomA.localeCompare(nomB, 'fr')
  })

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Barre d'actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <Link href="/sessions" className="w-full lg:w-auto">
          <Button variant="outline" className="w-full lg:w-auto">
            <ArrowLeft size={18} className="mr-2 text-ringenwald-red" />
            Retour aux sessions
          </Button>
        </Link>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleGenerateEmargement}>
            <Download size={18} className="mr-2 text-ringenwald-red" />
            Feuille d&apos;émargement
          </Button>
          <Button variant="outline" onClick={handleEdit}>
            <Edit size={18} className="mr-2 text-ringenwald-red" />
            Modifier
          </Button>
          <Button variant="danger" onClick={handleDeleteSession}>
            <Trash2 size={18} className="mr-2" />
            Supprimer
          </Button>
        </div>
      </div>

      {/* En-tête session */}
      <div className={`${panel} mb-6`}>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
          <div className="min-w-0 border-l-2 border-accent pl-4">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <h1 className="text-2xl sm:text-3xl font-bold text-white">
                {session.modules?.code} — {session.modules?.titre}
              </h1>
              <span className={`px-2.5 py-0.5 text-xs font-medium rounded-md ${getStatutColor(session.statut)}`}>
                {formatSessionStatut(session.statut)}
              </span>
            </div>
            <p className="text-sm text-accent font-medium flex items-center gap-2">
              <Calendar size={14} />
              {format(new Date(session.date), 'dd MMMM yyyy · HH:mm', { locale: fr })}
            </p>
          </div>
          <div className={`${inner} px-4 py-3 text-center shrink-0`}>
            <p className="text-2xl font-bold text-ringenwald-red">{inscriptionsActives}</p>
            <p className="text-xs text-text-secondary">/ {placesMax} inscrits</p>
            {placesRestantes > 0 ? (
              <p className="text-xs text-accent mt-1">{placesRestantes} place{placesRestantes !== 1 ? 's' : ''} restante{placesRestantes !== 1 ? 's' : ''}</p>
            ) : (
              <p className="text-xs text-ringenwald-red mt-1 font-medium">Session complète</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-text-secondary mb-1">Client</h3>
            <p className="text-text-primary">{session.client}</p>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-text-secondary mb-1">Adresse</h3>
            <p className="text-text-primary flex items-start gap-1.5">
              <MapPin size={14} className="shrink-0 mt-0.5 text-accent" />
              {session.adresse}
            </p>
          </div>
          {session.formateurs && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-text-secondary mb-1">Formateur</h3>
              <p className="text-text-primary flex items-center gap-1.5">
                <User size={14} className="shrink-0 text-accent" />
                {session.formateurs.prenom} {session.formateurs.nom}
              </p>
            </div>
          )}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-text-secondary mb-1">Présents</h3>
            <p className="text-text-primary flex items-center gap-1.5">
              <Users size={14} className="shrink-0 text-accent" />
              {presentCount} stagiaire{presentCount !== 1 ? 's' : ''}
            </p>
          </div>
          {session.modules?.programme_ppt_url && (
            <div className="md:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-text-secondary mb-1">Support PowerPoint</h3>
              <a
                href={session.modules.programme_ppt_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:text-ringenwald-red font-medium"
              >
                Ouvrir le PowerPoint du module →
              </a>
            </div>
          )}
          {session.notes && (
            <div className="md:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-text-secondary mb-2">Notes</h3>
              <div className={`${inner} p-4`}>
                <p className="text-text-primary whitespace-pre-wrap text-sm">{session.notes}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Section ajout de stagiaires */}
      <div className={`${panel} mb-6`}>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
          <div>
            <h2 className="text-xl font-semibold text-accent">Ajouter des stagiaires</h2>
            <p className="text-xs text-text-secondary mt-1">
              Recherchez et inscrivez des stagiaires à cette session
              {' — '}
              <span className={sessionComplet ? 'text-ringenwald-red font-medium' : 'text-accent font-medium'}>
                {inscriptionsActives}/{placesMax} inscrit{inscriptionsActives !== 1 ? 's' : ''}
                {sessionComplet
                  ? ' (limite atteinte)'
                  : `, ${placesRestantes} place${placesRestantes !== 1 ? 's' : ''} restante${placesRestantes !== 1 ? 's' : ''}`}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddStagiaire(!showAddStagiaire)}
              disabled={sessionTerminee}
            >
              <UserPlus size={18} className="mr-2 text-ringenwald-red" />
              {showAddStagiaire ? 'Masquer' : 'Ajouter des stagiaires'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsImportCSVOpen(true)}
              disabled={!inscriptionOuverte}
              title={
                sessionComplet
                  ? `Limite de ${placesMax} stagiaires atteinte`
                  : undefined
              }
              aria-label="Importer un CSV pour inscrire des stagiaires"
            >
              <FileSpreadsheet size={18} className="mr-2 text-accent" />
              Importer un CSV
            </Button>
          </div>
        </div>

        {showAddStagiaire && (
          <div className="space-y-4">
            {sessionComplet && (
              <p className="text-sm text-ringenwald-red bg-ringenwald-red/10 border border-ringenwald-red/30 rounded-lg px-4 py-3">
                Cette session a atteint sa capacité maximale de {placesMax} stagiaire{placesMax !== 1 ? 's' : ''}.
                Retirez un stagiaire ou augmentez le nombre de places dans les paramètres de la session.
              </p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-text-secondary" size={20} />
                <input
                  type="text"
                  placeholder="Rechercher par nom ou email..."
                  value={searchStagiaire}
                  onChange={(e) => setSearchStagiaire(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
              <div>
                <input
                  type="text"
                  placeholder="Filtrer par entreprise..."
                  value={searchEntreprise}
                  onChange={(e) => setSearchEntreprise(e.target.value)}
                  className="w-full px-4 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
            </div>

            {searchStagiaire.length < 2 && searchEntreprise.length < 2 && (
              <div className="flex justify-center">
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    try {
                      const currentSessionId = getRouteParamId(params.id)
                      const sessionRes = await fetch(`/api/sessions/${currentSessionId}`)
                      const sessionData = await sessionRes.json()
                      const currentSession = sessionData.session
                      
                      const res = await fetch('/api/stagiaires')
                      const data = await res.json()
                      const inscritsIds = currentSession?.inscriptions?.map((i: any) => i.stagiaires?.id) || []
                      const filtered = (data.stagiaires || []).filter(
                        (s: Stagiaire) => !inscritsIds.includes(s.id)
                      )
                      setStagiaires(filtered)
                    } catch (error) {
                      console.error('Erreur chargement stagiaires:', error)
                    }
                  }}
                >
                  <UserPlus size={18} className="mr-2 text-ringenwald-red" />
                  Charger tous les stagiaires disponibles
                </Button>
              </div>
            )}

            {selectedStagiaires.length > 0 && (
              <div className="bg-accent/10 border border-accent/30 rounded-lg p-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
                  <p className="text-sm font-semibold text-accent">
                    {selectedStagiaires.length} stagiaire{selectedStagiaires.length > 1 ? 's' : ''} sélectionné{selectedStagiaires.length > 1 ? 's' : ''}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      onClick={handleAddMultipleInscriptions}
                      disabled={addingMultiple || !inscriptionOuverte}
                      className="text-xs"
                    >
                      {addingMultiple ? (
                        'Inscription...'
                      ) : (
                        <>
                          <UserPlus size={14} className="mr-1 text-ringenwald-red" />
                          Inscrire {selectedStagiaires.length} stagiaire{selectedStagiaires.length > 1 ? 's' : ''}
                        </>
                      )}
                    </Button>
                    <button
                      type="button"
                      onClick={() => setSelectedStagiaires([])}
                      className="text-xs text-ringenwald-red hover:text-ringenwald-red-light transition-colors px-2"
                    >
                      Tout désélectionner
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedStagiaires.map(stagiaire => (
                    <div
                      key={stagiaire.id}
                      className="flex items-center gap-2 bg-accent/20 border border-accent/30 rounded-lg px-3 py-2"
                    >
                      <span className="text-sm text-text-primary font-medium">
                        {stagiaire.prenom} {stagiaire.nom}
                        {stagiaire.entreprise && (
                          <span className="text-xs text-text-secondary ml-1">({stagiaire.entreprise})</span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleStagiaire(stagiaire)}
                        className="text-ringenwald-red hover:text-ringenwald-red-light hover:bg-ringenwald-red/10 rounded p-1 transition-colors"
                        title="Retirer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {stagiaires.length > 0 && (
              <div className={`${inner} max-h-60 overflow-y-auto`}>
                <div className="p-3 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <p className="text-xs text-text-secondary">
                    {stagiaires.length} stagiaire{stagiaires.length > 1 ? 's' : ''} disponible{stagiaires.length > 1 ? 's' : ''}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleSelectAllFromList}
                      className="text-xs text-accent hover:text-ringenwald-red transition-colors px-2 py-1"
                    >
                      Tout sélectionner
                    </button>
                    {searchEntreprise.length >= 2 && stagiaires.length > 0 && (
                      <button
                        type="button"
                        onClick={handleSelectByEntreprise}
                        className="text-xs text-ringenwald-red hover:text-ringenwald-red-light transition-colors px-2 py-1 border border-ringenwald-red/40 rounded hover:bg-ringenwald-red/10"
                      >
                        Sélectionner cette entreprise
                      </button>
                    )}
                    {entreprisesUniques.length > 0 && searchEntreprise.length < 2 && (
                      <div className="flex flex-wrap gap-1">
                        {entreprisesUniques.slice(0, 3).map((entreprise, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setSearchEntreprise(entreprise)
                              setTimeout(() => {
                                const stagiairesEntreprise = stagiaires.filter(
                                  (s) => s.entreprise === entreprise
                                )
                                addStagiairesToSelection(stagiairesEntreprise)
                              }, 100)
                            }}
                            className="text-xs text-accent hover:text-ringenwald-red transition-colors px-2 py-1 border border-accent/30 rounded hover:bg-accent/10"
                          >
                            {entreprise}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                {stagiaires.map(stagiaire => {
                  const isSelected = selectedStagiaires.find(s => s.id === stagiaire.id)
                  return (
                    <div
                      key={stagiaire.id}
                      className={`p-3 border-b border-border last:border-b-0 transition-colors ${
                        isSelected ? 'bg-accent/5' : 'hover:bg-card'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={!!isSelected}
                            onChange={() => handleToggleStagiaire(stagiaire)}
                            disabled={!inscriptionOuverte && !isSelected}
                            className="w-4 h-4 text-accent bg-background border-border rounded focus:ring-accent cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-text-primary">
                              {stagiaire.prenom} {stagiaire.nom}
                            </p>
                            <p className="text-sm text-text-secondary truncate">{stagiaire.email}</p>
                            {stagiaire.entreprise && (
                              <p className="text-sm text-accent">{stagiaire.entreprise}</p>
                            )}
                            {stagiaire.telephone && (
                              <p className="text-sm text-text-secondary">{stagiaire.telephone}</p>
                            )}
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          onClick={() => handleAddInscription(stagiaire.id)}
                          disabled={
                            addingStagiaire === stagiaire.id ||
                            !!isSelected ||
                            !inscriptionOuverte
                          }
                          className="text-xs shrink-0"
                        >
                          {addingStagiaire === stagiaire.id ? (
                            'Ajout...'
                          ) : isSelected ? (
                            'Sélectionné'
                          ) : (
                            <>
                              <UserPlus size={14} className="mr-1 text-ringenwald-red" />
                              Inscrire
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {showAddStagiaire && (
              <>
                {((searchStagiaire.length >= 2 || searchEntreprise.length >= 2) && stagiaires.length === 0) && (
                  <div className={`${inner} p-4`}>
                    <p className="text-text-secondary text-sm text-center">
                      Aucun stagiaire trouvé. Essayez une autre recherche.
                    </p>
                  </div>
                )}
                {searchStagiaire.length < 2 && searchEntreprise.length < 2 && stagiaires.length === 0 && (
                  <div className={`${inner} p-4`}>
                    <p className="text-text-secondary text-sm text-center">
                      Tapez au moins 2 caractères dans un des champs pour rechercher un stagiaire
                    </p>
                    <p className="text-text-secondary text-xs text-center mt-2">
                      Ou cliquez sur « Charger tous les stagiaires disponibles » pour voir la liste complète
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Questionnaire de satisfaction (QR code) */}
      {session.inscriptions && session.inscriptions.length > 0 && (
        <div className={`${panel} mb-6`}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-accent">Questionnaire de satisfaction</h2>
              <p className="text-xs text-text-secondary mt-1">
                QR code anonyme · {retoursQuestionnaireCount}/{retoursQuestionnaireTotal} retour
                {retoursQuestionnaireTotal !== 1 ? 's' : ''} (1 par inscrit) — export Excel depuis Retours
              </p>
            </div>
            <Button
              variant="outline"
              className="text-xs shrink-0"
              onClick={() => setIsQrModalOpen(true)}
            >
              <QrCode size={16} className="mr-1.5 text-ringenwald-red" />
              QR code fin de formation
            </Button>
          </div>
        </div>
      )}

      {/* Inscriptions et présences */}
      <div className={panel}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
          <h2 className="text-xl font-semibold text-ringenwald-red">
            Inscriptions
            {session.inscriptions && session.inscriptions.length > 0 && (
              <span className="text-accent ml-2">({session.inscriptions.length})</span>
            )}
          </h2>
          {presentCount > 0 && (
            <Button
              variant="outline"
              onClick={handleDownloadAllAttestations}
              disabled={downloadingAttestations}
              className="text-sm w-full sm:w-auto"
            >
              <Download size={16} className="mr-2 text-accent" />
              {downloadingAttestations ? 'Génération en cours...' : 'Dossier Attestations'}
            </Button>
          )}
        </div>

        {session.inscriptions && session.inscriptions.length > 0 ? (
          <>
            {/* Synthèse rapide */}
            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className={`${inner} px-4 py-3 text-center`}>
                <p className="text-lg font-bold text-white">{session.inscriptions.length}</p>
                <p className="text-xs text-text-secondary">Inscrits</p>
              </div>
              <div className={`${inner} px-4 py-3 text-center`}>
                <p className="text-lg font-bold text-accent">{presentCount}</p>
                <p className="text-xs text-text-secondary">Présents</p>
              </div>
              <div className={`${inner} px-4 py-3 text-center`}>
                <p className="text-lg font-bold text-emerald-400">{attestationCount}</p>
                <p className="text-xs text-text-secondary">Attestations</p>
              </div>
            </div>

            {/* Tableau desktop */}
            <div className={`${inner} hidden lg:block overflow-hidden`}>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left">
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-text-secondary">Stagiaire</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-text-secondary w-36">Présence</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-text-secondary w-52">Attestation</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-text-secondary w-24 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {inscriptionsTriees.map((inscription) => {
                    const isPresent = presences[inscription.id] ?? inscription.presence_confirmee
                    return (
                      <tr
                        key={inscription.id}
                        className="border-b border-border/60 last:border-b-0 hover:bg-card/60 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <p className="font-medium text-text-primary">
                            {inscription.stagiaires?.prenom} {inscription.stagiaires?.nom}
                          </p>
                          <p className="text-xs text-text-secondary truncate max-w-xs">{inscription.stagiaires?.email}</p>
                        </td>
                        <td className="px-4 py-3">
                          <label className="inline-flex items-center gap-2 cursor-pointer group">
                            <input
                              type="checkbox"
                              checked={!!isPresent}
                              onChange={(e) => handlePresenceChange(inscription.id, e.target.checked)}
                              className="sr-only"
                            />
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                                isPresent
                                  ? 'bg-accent/15 text-accent border-accent/30'
                                  : 'bg-background text-text-secondary border-border group-hover:border-accent/40'
                              }`}
                            >
                              {isPresent ? <CheckCircle2 size={13} /> : <Circle size={13} />}
                              {isPresent ? 'Présent' : 'Absent'}
                            </span>
                          </label>
                        </td>
                        <td className="px-4 py-3">
                          {inscription.attestation_delivree ? (
                            <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                              <FileCheck size={13} />
                              Délivrée
                            </span>
                          ) : isPresent ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button
                                variant="outline"
                                className="text-xs py-1 px-2"
                                onClick={() => handleGenerateAttestation(inscription.id)}
                              >
                                <Download size={12} className="mr-1 text-accent" />
                                Générer
                              </Button>
                              <label className="cursor-pointer">
                                <input
                                  type="file"
                                  accept=".pdf"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0]
                                    if (file) handleUploadAttestation(inscription.id, file)
                                  }}
                                  className="hidden"
                                />
                                <span className="inline-flex items-center px-2 py-1 rounded-lg text-xs font-medium text-text-secondary border border-border hover:border-accent/40 hover:text-accent cursor-pointer transition-colors">
                                  <Upload size={12} className="mr-1" />
                                  Upload
                                </span>
                              </label>
                            </div>
                          ) : (
                            <span className="text-xs text-text-secondary">Présence requise</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="danger"
                            onClick={() => handleDeleteInscription(inscription.id)}
                            className="text-xs py-1 px-2"
                            aria-label={`Retirer ${inscription.stagiaires?.prenom} ${inscription.stagiaires?.nom}`}
                          >
                            <UserMinus size={14} />
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Cartes mobile / tablette */}
            <div className="lg:hidden space-y-2">
              {inscriptionsTriees.map((inscription) => {
                const isPresent = presences[inscription.id] ?? inscription.presence_confirmee
                return (
                  <article
                    key={inscription.id}
                    className={`${inner} overflow-hidden ${isPresent ? 'border-l-2 border-l-accent' : ''}`}
                  >
                    <div className="px-4 py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-text-primary">
                          {inscription.stagiaires?.prenom} {inscription.stagiaires?.nom}
                        </p>
                        <p className="text-xs text-text-secondary truncate">{inscription.stagiaires?.email}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {inscription.attestation_delivree && (
                          <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            <FileCheck size={11} />
                            Attest.
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border ${
                            isPresent
                              ? 'bg-accent/15 text-accent border-accent/30'
                              : 'bg-background text-text-secondary border-border'
                          }`}
                        >
                          {isPresent ? <CheckCircle2 size={11} /> : <Circle size={11} />}
                          {isPresent ? 'Présent' : 'Absent'}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-t border-border bg-background/40">
                      <label className="flex items-center gap-2 cursor-pointer mr-auto">
                        <input
                          type="checkbox"
                          checked={!!isPresent}
                          onChange={(e) => handlePresenceChange(inscription.id, e.target.checked)}
                          className="w-4 h-4 text-accent bg-background border-border rounded focus:ring-accent"
                        />
                        <span className="text-xs text-text-secondary">Marquer présent</span>
                      </label>
                      {!inscription.attestation_delivree && isPresent && (
                        <>
                          <Button
                            variant="outline"
                            className="text-xs"
                            onClick={() => handleGenerateAttestation(inscription.id)}
                          >
                            <Download size={12} className="mr-1 text-accent" />
                            Générer
                          </Button>
                          <label className="cursor-pointer">
                            <input
                              type="file"
                              accept=".pdf"
                              onChange={(e) => {
                                const file = e.target.files?.[0]
                                if (file) handleUploadAttestation(inscription.id, file)
                              }}
                              className="hidden"
                            />
                            <span className="inline-flex items-center px-2.5 py-1.5 rounded-lg text-xs font-medium text-white border border-white/30 hover:bg-white/10 cursor-pointer">
                              <Upload size={12} className="mr-1 text-ringenwald-red" />
                              Upload
                            </span>
                          </label>
                        </>
                      )}
                      <Button
                        variant="danger"
                        onClick={() => handleDeleteInscription(inscription.id)}
                        className="text-xs ml-auto sm:ml-0"
                      >
                        <UserMinus size={12} className="mr-1" />
                        Retirer
                      </Button>
                    </div>
                  </article>
                )
              })}
            </div>
          </>
        ) : (
          <div className={`${inner} text-center py-10 px-4`}>
            <p className="text-text-secondary mb-2">Aucun stagiaire inscrit pour cette session.</p>
            <p className="text-sm text-text-secondary">
              Utilisez la section « Ajouter des stagiaires » ci-dessus pour inscrire des stagiaires.
            </p>
          </div>
        )}
      </div>

      {session.statut !== 'terminee' && session.statut !== 'annulee' && (
        <div className="flex justify-end mt-6">
          <Button variant="outline" onClick={handleFinishSession}>
            Terminer la session
          </Button>
        </div>
      )}

      {/* Modal de modification */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Modifier la session"
      >
        {session && (
          <SessionForm
            initialData={{
              module_id: session.module_id || session.modules?.id || '',
              date: session.date || '',
              client: session.client || '',
              adresse: session.adresse || '',
              formateur_id: session.formateur_id || session.formateurs?.id || '',
              places_max: session.places_max,
              statut: session.statut || 'planifiee',
              notes: session.notes || '',
            }}
            modules={modules}
            onSubmit={handleUpdateSession}
            onCancel={() => setIsEditModalOpen(false)}
          />
        )}
      </Modal>

      <ImportCSVToSessionModal
        isOpen={isImportCSVOpen}
        onClose={() => setIsImportCSVOpen(false)}
        sessionId={session.id}
        placesMax={placesMax}
        placesRestantes={placesRestantes}
        onSuccess={() => loadSession()}
      />

      <QuestionnaireQrModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        sessionId={session.id}
        sessionLabel={`${session.modules?.code ?? ''} — ${session.client}`}
      />
    </div>
  )
}
