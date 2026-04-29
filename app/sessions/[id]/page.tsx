'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Edit, Trash2, Download, Search, UserPlus, X, UserMinus, FileSpreadsheet, FolderOpen } from 'lucide-react'
import Button from '@/components/Button'
import Modal from '@/components/Modal'
import SessionForm from '@/components/SessionForm'
import ImportCSVToSessionModal from '@/components/ImportCSVToSessionModal'
import Link from 'next/link'
import { useToast } from '@/contexts/ToastContext'
import { useConfirm } from '@/contexts/ConfirmContext'
import Spinner from '@/components/Spinner'
import { isLikelyPdfBuffer } from '@/lib/pdfMagic'
import {
  formatSessionDateTimeLineParis,
  sessionDateToDatetimeLocalValue,
} from '@/lib/sessionDateParis'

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
    attestation_url?: string | null
    stagiaires?: {
      nom: string
      prenom: string
      entreprise?: string
      fonction: string
      notes?: string
    }
  }>
}

interface Stagiaire {
  id: string
  nom: string
  prenom: string
  entreprise?: string
  fonction: string
  notes?: string
}

export default function SessionDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { showToast } = useToast()
  const { confirm } = useConfirm()
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [presences, setPresences] = useState<Record<string, boolean>>({})
  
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
  const [formateurs, setFormateurs] = useState<Array<{ id: string; nom: string; prenom: string }>>([])
  const [isImportCSVOpen, setIsImportCSVOpen] = useState(false)

  const loadSession = async (sessionIdOverride?: string) => {
    // Utiliser l'ID fourni ou résoudre params.id
    let sessionId: string
    if (sessionIdOverride) {
      sessionId = sessionIdOverride
    } else {
      sessionId = Array.isArray(params.id) ? params.id[0] : (params.id as string)
    }
    
    if (!sessionId) {
      console.error('ID de session manquant')
      setLoading(false)
      return null
    }
    
    setLoading(true)
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, { cache: 'no-store' })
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
      const sessionId = Array.isArray(params.id) ? params.id[0] : (params.id as string)
      if (sessionId) {
        await loadSession(sessionId)
      }
    }
    loadSessionAsync()
  }, [params.id])

  useEffect(() => {
    // Charger les modules et formateurs pour le formulaire de modification
    Promise.all([
      fetch('/api/modules', { cache: 'no-store' }).then(res => res.json()).then(data => setModules(data.modules || [])),
      fetch('/api/formateurs', { cache: 'no-store' }).then(res => res.json()).then(data => setFormateurs(data.formateurs || []))
    ]).catch(console.error)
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
    setSelectedStagiaires(prev => {
      const isSelected = prev.find(s => s.id === stagiaire.id)
      if (isSelected) {
        return prev.filter(s => s.id !== stagiaire.id)
      } else {
        return [...prev, stagiaire]
      }
    })
  }

  const handleSelectAllFromList = () => {
    const newSelected = stagiaires.filter(s => 
      !selectedStagiaires.find(sel => sel.id === s.id)
    )
    setSelectedStagiaires(prev => [...prev, ...newSelected])
  }

  const handleSelectByEntreprise = () => {
    if (!searchEntreprise.trim()) return
    
    const entrepriseLower = searchEntreprise.toLowerCase().trim()
    const stagiairesEntreprise = stagiaires.filter(
      s => s.entreprise?.toLowerCase().includes(entrepriseLower) &&
      !selectedStagiaires.find(sel => sel.id === s.id)
    )
    setSelectedStagiaires(prev => [...prev, ...stagiairesEntreprise])
  }

  // Extraire les entreprises uniques de la liste actuelle
  const entreprisesUniques = Array.from(
    new Set(stagiaires.map(s => s.entreprise).filter(Boolean))
  ).sort()

  const handleAddInscription = async (stagiaireId: string) => {
    // Résoudre params.id
    const currentSessionId = Array.isArray(params.id) ? params.id[0] : (params.id as string)
    
    if (!currentSessionId || addingStagiaire) return
    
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
        showToast(error.error || 'Erreur lors de l\'inscription', 'error')
        return
      }

      // Recharger la session pour afficher le nouveau stagiaire
      const updatedSession = await loadSession(currentSessionId)
      
      if (!updatedSession) {
        console.error('Erreur lors du rechargement de la session')
        if (!session) {
          showToast('Erreur lors du rechargement de la session', 'error')
        }
        return
      }
      
      // Retirer le stagiaire de la liste de recherche et de la sélection
      setStagiaires(prev => prev.filter(s => s.id !== stagiaireId))
      setSelectedStagiaires(prev => prev.filter(s => s.id !== stagiaireId))
    } catch (error) {
      console.error('Erreur:', error)
      showToast('Erreur lors de l\'inscription', 'error')
    } finally {
      setAddingStagiaire(null)
    }
  }

  const handleAddMultipleInscriptions = async () => {
    // Résoudre params.id
    const currentSessionId = Array.isArray(params.id) ? params.id[0] : (params.id as string)
    
    if (!currentSessionId || addingMultiple || selectedStagiaires.length === 0) return
    
    // Vérifier les places disponibles avant d'inscrire
    try {
      const sessionRes = await fetch(`/api/sessions/${currentSessionId}`)
      if (!sessionRes.ok) {
        const errorData = await sessionRes.json().catch(() => ({ error: 'Erreur lors de la récupération' }))
        showToast(errorData.error || 'Erreur lors de la récupération de la session', 'error')
        return
      }
      const sessionData = await sessionRes.json()
      const currentSession = sessionData.session

      if (!currentSession) {
        showToast('Session non trouvée', 'error')
        return
      }

      // Vérifier si on a assez de places
      if (currentSession.places_disponibles < selectedStagiaires.length) {
        showToast(`Places insuffisantes : ${currentSession.places_disponibles} disponible(s) pour ${selectedStagiaires.length} stagiaire(s).`, 'error')
        return
      }
    } catch (error) {
      console.error('Erreur vérification places:', error)
      showToast('Erreur lors de la vérification des places disponibles', 'error')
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
        showToast(`${succeeded} inscrit(s), ${failed} erreur(s).`, 'info')
      } else if (failed > 0) {
        showToast(`Aucun stagiaire inscrit. ${errors.slice(0, 2).join(' ')}`, 'error')
      } else {
        showToast(`${succeeded} stagiaire(s) inscrit(s) avec succès.`, 'success')
      }
    } catch (error) {
      console.error('Erreur:', error)
      showToast('Erreur lors de l\'inscription multiple', 'error')
    } finally {
      setAddingMultiple(false)
    }
  }

  const handlePresenceChange = async (inscriptionId: string, present: boolean) => {
    setPresences(prev => ({ ...prev, [inscriptionId]: present }))

    try {
      const currentSessionId = Array.isArray(params.id) ? params.id[0] : (params.id as string)
      const res = await fetch(`/api/sessions/${currentSessionId}/presences`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          presences: [{ inscription_id: inscriptionId, present }],
        }),
      })
      if (!res.ok) {
        setPresences(prev => ({ ...prev, [inscriptionId]: !present }))
      }
    } catch (error) {
      console.error('Erreur mise à jour présence:', error)
      setPresences(prev => ({ ...prev, [inscriptionId]: !present }))
    }
  }

  const handleGenerateEmargement = async () => {
    const currentSessionId = Array.isArray(params.id) ? params.id[0] : (params.id as string)
    if (!currentSessionId) return
    try {
      const res = await fetch(`/api/sessions/${currentSessionId}/emargement`, {
        method: 'POST',
        cache: 'no-store',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
        body: JSON.stringify({}),
      })
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string }
        showToast(err.error || `Erreur ${res.status}`, 'error')
        return
      }
      const buf = await res.arrayBuffer()
      if (!isLikelyPdfBuffer(buf)) {
        showToast('Réponse inattendue (pas un PDF).', 'error')
        return
      }
      const cd = res.headers.get('Content-Disposition')
      let filename = `emargement-${currentSessionId}.pdf`
      if (cd) {
        const m = cd.match(/filename="([^"]+)"/)
        if (m?.[1]) {
          filename = m[1].replace(/[/\\?%*:|"<>]/g, '_').replace(/\.\./g, '_').slice(0, 180) || filename
        }
      }
      const blob = new Blob([buf], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      showToast('Feuille d’émargement téléchargée.', 'success')
    } catch (error) {
      console.error('Erreur téléchargement émargement:', error)
      showToast('Impossible de télécharger la feuille d’émargement.', 'error')
    }
  }

  const handleGenerateAttestation = async (inscriptionId: string) => {
    try {
      const res = await fetch(`/api/inscriptions/${inscriptionId}/attestation`, {
        method: 'POST',
        cache: 'no-store',
        credentials: 'include',
      })

      if (!res.ok) {
        const error = await res.json()
        showToast(error.error || 'Erreur lors de la génération de l\'attestation', 'error')
        return
      }

      await res.json()
      showToast('Attestation enregistrée (PDF à jour).', 'success')
      
      // Recharger la session
      const currentSessionId = Array.isArray(params.id) ? params.id[0] : (params.id as string)
      await loadSession(currentSessionId)
    } catch (error) {
      console.error('Erreur génération attestation:', error)
      showToast('Erreur lors de la génération de l\'attestation', 'error')
    }
  }

  const handleEdit = () => {
    setIsEditModalOpen(true)
  }

  const handleUpdateSession = async (formData: any) => {
    if (!session) return

    try {
      const payload = { ...formData }
      if (payload.date) {
        payload.date = new Date(payload.date).toISOString()
      }

      const currentSessionId = session.id || (Array.isArray(params.id) ? params.id[0] : (params.id as string))
      const res = await fetch(`/api/sessions/${currentSessionId}`, {
        method: 'PUT',
        cache: 'no-store',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const error = await res.json()
        showToast(error.error || 'Erreur lors de la modification', 'error')
        return
      }

      setIsEditModalOpen(false)
      await loadSession(currentSessionId)
      showToast(
        'Session modifiée. Les attestations ont été réinitialisées : régénérez-les si nécessaire.',
        'success'
      )
    } catch (error) {
      console.error('Erreur:', error)
      showToast('Erreur lors de la modification', 'error')
    }
  }

  const handleDeleteSession = async () => {
    if (!session) return

    const ok = await confirm({
      title: 'Supprimer la session',
      message: 'Êtes-vous sûr de vouloir supprimer cette session ? Cette action est irréversible et supprimera toutes les inscriptions associées.',
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return

    try {
      const currentSessionId = session.id || (Array.isArray(params.id) ? params.id[0] : (params.id as string))
      const res = await fetch(`/api/sessions/${currentSessionId}`, {
        method: 'DELETE',
      })

      if (!res.ok) {
        const error = await res.json()
        showToast(error.error || 'Erreur lors de la suppression', 'error')
        return
      }

      showToast('Session supprimée.', 'success')
      router.push('/sessions')
    } catch (error) {
      console.error('Erreur:', error)
      showToast('Erreur lors de la suppression', 'error')
    }
  }

  const handleDeleteInscription = async (inscriptionId: string) => {
    const ok = await confirm({
      title: 'Retirer le stagiaire',
      message: 'Êtes-vous sûr de vouloir retirer ce stagiaire de cette session ?',
      confirmLabel: 'Retirer',
      danger: true,
    })
    if (!ok) return

    try {
      const res = await fetch(`/api/inscriptions/${inscriptionId}`, {
        method: 'DELETE',
      })

      if (!res.ok) {
        const error = await res.json()
        showToast(error.error || 'Erreur lors de la suppression', 'error')
        return
      }

      showToast('Stagiaire retiré de la session.', 'success')

      // Recharger la session pour mettre à jour les inscriptions
      const currentSessionId = Array.isArray(params.id) ? params.id[0] : (params.id as string)
      const updatedSession = await loadSession(currentSessionId)
      
      if (!updatedSession) {
        console.error('Erreur lors du rechargement de la session')
        if (!session) {
          showToast('Erreur lors du rechargement de la session', 'error')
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
      showToast('Erreur lors de la suppression', 'error')
    }
  }

  const handleFinishSession = async () => {
    if (!session) return

    const ok = await confirm({
      title: 'Clôturer la formation',
      message:
        'Confirmer la clôture ? Le statut passera à « terminée ». Si toutes les attestations des présents sont générées, le dossier PDF complet sera proposé au téléchargement.',
      confirmLabel: 'Clôturer',
      danger: false,
    })
    if (!ok) return

    try {
      const currentSessionId = session.id || (Array.isArray(params.id) ? params.id[0] : (params.id as string))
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
        showToast(error.error || 'Erreur lors de la clôture de la session', 'error')
        return
      }

      const updatedSession = await loadSession(currentSessionId)
      showToast('Session terminée avec succès.', 'success')

      const list = (updatedSession?.inscriptions || []) as Array<{
        presence_confirmee?: boolean
        attestation_delivree?: boolean
        attestation_url?: string | null
      }>
      const presents = list.filter((i) => i.presence_confirmee)
      const allPresentsHaveAttestation =
        presents.length > 0 &&
        presents.every((i) => i.attestation_delivree && i.attestation_url)
      const hasAnyAttestation = list.some((i) => i.attestation_delivree && i.attestation_url)

      if (allPresentsHaveAttestation && hasAnyAttestation) {
        try {
          const dossierRes = await fetch(
            `/api/sessions/${currentSessionId}/dossier-attestations`,
            { credentials: 'include', cache: 'no-store' }
          )
          if (dossierRes.ok) {
            const cd = dossierRes.headers.get('Content-Disposition')
            let filename = 'dossier-attestations.pdf'
            if (cd) {
              const m = cd.match(/filename="([^"]+)"/)
              if (m?.[1]) filename = m[1]
            }
            const buf = await dossierRes.arrayBuffer()
            if (!isLikelyPdfBuffer(buf)) {
              try {
                const j = JSON.parse(
                  new TextDecoder().decode(buf.slice(0, 4000))
                ) as { error?: string }
                showToast(j.error || 'Le serveur n’a pas renvoyé un PDF.', 'error')
              } catch {
                showToast('Réponse invalide : ce n’est pas un fichier PDF.', 'error')
              }
            } else {
              const blob = new Blob([buf], { type: 'application/pdf' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = filename
              document.body.appendChild(a)
              a.click()
              a.remove()
              URL.revokeObjectURL(url)
              showToast('Dossier PDF téléchargé.', 'success')
            }
          } else {
            const j = (await dossierRes.json().catch(() => ({}))) as { error?: string }
            showToast(j.error || 'Impossible de générer le dossier PDF.', 'error')
          }
        } catch {
          showToast('Erreur lors du téléchargement du dossier PDF.', 'error')
        }
      } else if (hasAnyAttestation) {
        showToast(
          'Téléchargez le dossier PDF depuis « Dossier attestations » si besoin.',
          'info'
        )
      }
    } catch (error) {
      console.error('Erreur clôture session:', error)
      showToast('Erreur lors de la clôture de la session', 'error')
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

  if (!session) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center text-ringenwald-red">Session non trouvée</div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <Link href="/sessions" className="w-full sm:w-auto">
          <Button variant="outline" className="w-full sm:w-auto">
            <ArrowLeft size={18} className="mr-2 text-ringenwald-red" />
            Retour aux sessions
          </Button>
        </Link>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <Link href={`/sessions/${session.id}/dossier-attestations`} className="w-full sm:w-auto">
            <Button variant="outline" className="w-full sm:w-auto">
              <FolderOpen size={18} className="mr-2 text-accent" />
              Dossier attestations
            </Button>
          </Link>
          <Button
            variant="outline"
            onClick={handleGenerateEmargement}
            className="w-full sm:w-auto"
          >
            <Download size={18} className="mr-2 text-ringenwald-red" />
            Feuille d'émargement
          </Button>
          <Button
            variant="outline"
            onClick={handleEdit}
            className="w-full sm:w-auto"
          >
            <Edit size={18} className="mr-2 text-ringenwald-red" />
            Modifier la session
          </Button>
          <Button
            variant="danger"
            onClick={handleDeleteSession}
            className="w-full sm:w-auto"
          >
            <Trash2 size={18} className="mr-2" />
            Supprimer
          </Button>
        </div>
      </div>

      {/* Informations session */}
      <div className="bg-card border border-accent/20 rounded-lg p-6 mb-6 shadow-lg shadow-accent/5">
        <h1 className="text-3xl font-bold text-white mb-6">
          {session.modules?.code} - {session.modules?.titre}
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-sm font-medium text-text-secondary mb-2">Dates</h3>
            <p className="text-text-primary">
                {formatSessionDateTimeLineParis(session.date)}
            </p>
          </div>
          <div>
            <h3 className="text-sm font-medium text-text-secondary mb-2">Client</h3>
            <p className="text-text-primary">{session.client}</p>
          </div>
          <div>
            <h3 className="text-sm font-medium text-text-secondary mb-2">Adresse</h3>
            <p className="text-text-primary">{session.adresse}</p>
          </div>
          {session.formateurs && (
            <div>
              <h3 className="text-sm font-medium text-text-secondary mb-2">Formateur</h3>
              <p className="text-text-primary">
                {session.formateurs.prenom} {session.formateurs.nom}
              </p>
            </div>
          )}
          <div>
            <h3 className="text-sm font-medium text-text-secondary mb-2">Places</h3>
            <p className="text-text-primary">
              {session.places_disponibles} place{session.places_disponibles !== 1 ? 's' : ''}/{session.places_max} place{session.places_max !== 1 ? 's' : ''}
            </p>
          </div>
          {session.modules?.programme_ppt_url && (
            <div className="md:col-span-2">
              <h3 className="text-sm font-medium text-text-secondary mb-2">📽 Support PowerPoint</h3>
              <a
                href={session.modules.programme_ppt_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:text-ringenwald-red flex items-center space-x-2"
              >
                <span>Ouvrir le PowerPoint du module</span>
              </a>
            </div>
          )}
          {session.notes && (
            <div className="md:col-span-2">
              <h3 className="text-sm font-medium text-text-secondary mb-2">Notes</h3>
              <p className="text-text-primary whitespace-pre-wrap">{session.notes}</p>
            </div>
          )}
        </div>
      </div>

      {/* Section ajout de stagiaires */}
      <div className="bg-card border border-accent/20 rounded-lg p-6 mb-6 shadow-lg shadow-accent/5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-semibold text-accent">Ajouter des stagiaires</h2>
            <p className="text-xs text-text-secondary mt-1">
              Recherchez et inscrivez des stagiaires à cette session
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddStagiaire(!showAddStagiaire)}
            >
              <UserPlus size={18} className="mr-2 text-ringenwald-red" />
              {showAddStagiaire ? 'Masquer' : 'Ajouter des stagiaires'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsImportCSVOpen(true)}
              aria-label="Importer un CSV pour inscrire des stagiaires"
            >
              <FileSpreadsheet size={18} className="mr-2 text-accent" />
              Importer un CSV
            </Button>
          </div>
        </div>

        {showAddStagiaire && (
          <div className="space-y-4">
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

            {/* Bouton pour charger tous les stagiaires */}
            {searchStagiaire.length < 2 && searchEntreprise.length < 2 && (
              <div className="flex justify-center">
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    try {
                      // S'assurer d'avoir les dernières données de session
                      const currentSessionId = Array.isArray(params.id) ? params.id[0] : (params.id as string)
                      const sessionRes = await fetch(`/api/sessions/${currentSessionId}`)
                      const sessionData = await sessionRes.json()
                      const currentSession = sessionData.session
                      
                      const res = await fetch('/api/stagiaires')
                      const data = await res.json()
                      // Utiliser les inscriptions les plus récentes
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

            {/* Liste des stagiaires sélectionnés */}
            {selectedStagiaires.length > 0 && (
              <div className="bg-accent/10 border border-accent/30 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-semibold text-accent">
                    ✓ {selectedStagiaires.length} stagiaire{selectedStagiaires.length > 1 ? 's' : ''} sélectionné{selectedStagiaires.length > 1 ? 's' : ''}
                  </p>
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      onClick={handleAddMultipleInscriptions}
                      disabled={addingMultiple}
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
                      className="flex items-center space-x-2 bg-accent/20 border border-accent/30 rounded-lg px-3 py-2"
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
                        className="ml-2 text-ringenwald-red hover:text-ringenwald-red-light hover:bg-ringenwald-red/20 rounded p-1 transition-colors"
                        title="Retirer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Liste des résultats de recherche */}
            {stagiaires.length > 0 && (
              <div className="bg-background border border-border rounded-lg max-h-60 overflow-y-auto">
                <div className="p-2 border-b border-border bg-card flex items-center justify-between">
                  <p className="text-xs text-text-secondary">
                    {stagiaires.length} stagiaire{stagiaires.length > 1 ? 's' : ''} disponible{stagiaires.length > 1 ? 's' : ''}
                  </p>
                  <div className="flex space-x-2">
                    <button
                      type="button"
                      onClick={handleSelectAllFromList}
                      className="text-xs text-accent hover:text-accent-hover transition-colors px-2 py-1"
                    >
                      Tout sélectionner
                    </button>
                    {searchEntreprise.length >= 2 && stagiaires.length > 0 && (
                      <button
                        type="button"
                        onClick={handleSelectByEntreprise}
                        className="text-xs text-ringenwald-red hover:text-ringenwald-red-light transition-colors px-2 py-1 border border-ringenwald-red/50 rounded hover:bg-ringenwald-red/10"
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
                              setSearchEntreprise(entreprise ?? '')
                              setTimeout(() => {
                                const stagiairesEntreprise = stagiaires.filter(
                                  s => s.entreprise === entreprise &&
                                  !selectedStagiaires.find(sel => sel.id === s.id)
                                )
                                setSelectedStagiaires(prev => [...prev, ...stagiairesEntreprise])
                              }, 100)
                            }}
                            className="text-xs text-accent hover:text-accent-hover transition-colors px-2 py-1 border border-accent/30 rounded hover:bg-accent/10"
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
                      className={`p-3 hover:bg-card border-b border-border last:border-b-0 transition-colors ${
                        isSelected ? 'bg-accent/5' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3 flex-1">
                          <input
                            type="checkbox"
                            checked={!!isSelected}
                            onChange={() => handleToggleStagiaire(stagiaire)}
                            className="w-4 h-4 text-accent bg-background border-border rounded focus:ring-accent cursor-pointer"
                          />
                          <div className="flex-1">
                            <p className="font-medium text-text-primary">
                              {stagiaire.prenom} {stagiaire.nom}
                            </p>
                            {stagiaire.entreprise && (
                              <p className="text-sm text-accent">🏢 {stagiaire.entreprise}</p>
                            )}
                            <p className="text-sm text-text-secondary">{stagiaire.fonction}</p>
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          onClick={() => handleAddInscription(stagiaire.id)}
                          disabled={addingStagiaire === stagiaire.id || !!isSelected}
                          className="ml-3 text-xs"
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
                  <div className="bg-background border border-border rounded-lg p-4">
                    <p className="text-text-secondary text-sm text-center">
                      Aucun stagiaire trouvé. Essayez une autre recherche.
                    </p>
                  </div>
                )}
                {searchStagiaire.length < 2 && searchEntreprise.length < 2 && stagiaires.length === 0 && (
                  <div className="bg-background border border-border rounded-lg p-4">
                    <p className="text-text-secondary text-sm text-center">
                      💡 Tapez au moins 2 caractères dans un des champs pour rechercher un stagiaire
                    </p>
                    <p className="text-text-secondary text-xs text-center mt-2">
                      Ou cliquez sur "Charger tous les stagiaires disponibles" pour voir la liste complète
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Inscriptions et présences */}
      <div className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg shadow-accent/5">
        <h2 className="text-xl font-semibold text-ringenwald-red mb-4">
          Inscriptions {session.inscriptions && session.inscriptions.length > 0 && `(${session.inscriptions.length})`}
        </h2>
        
        {session.inscriptions && session.inscriptions.length > 0 ? (
          <div className="space-y-4">
            {session.inscriptions.map((inscription) => (
              <div
                key={inscription.id}
                className="p-4 sm:p-5 bg-background border border-border rounded-lg"
              >
                {/* Ligne 1 : infos stagiaire */}
                <div className="mb-4">
                  <p className="font-medium text-text-primary">
                    {inscription.stagiaires?.prenom} {inscription.stagiaires?.nom}
                  </p>
                  {inscription.stagiaires?.entreprise && (
                    <p className="text-sm text-text-secondary">{inscription.stagiaires.entreprise}</p>
                  )}
                  <p className="text-sm text-text-secondary">Statut: {inscription.statut}</p>
                </div>

                {/* Ligne 2 : présence + actions (empilés sur mobile, alignés sur desktop) */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <label className="flex items-center gap-2 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={presences[inscription.id] || false}
                      onChange={(e) => handlePresenceChange(inscription.id, e.target.checked)}
                      className="w-4 h-4 text-accent bg-background border-border rounded focus:ring-accent"
                    />
                    <span className="text-sm text-text-secondary">Présent</span>
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    {(presences[inscription.id] ?? inscription.presence_confirmee) ? (
                      <>
                        {inscription.attestation_delivree ? (
                          <>
                            <span className="text-xs px-3 py-2 rounded bg-accent/20 text-accent border border-accent/30 shrink-0">
                              ✓ Attestation délivrée
                            </span>
                            <Button
                              variant="outline"
                              className="text-xs shrink-0"
                              onClick={() => handleGenerateAttestation(inscription.id)}
                            >
                              <Download size={14} className="mr-1.5 text-accent shrink-0" />
                              <span className="whitespace-nowrap">Régénérer l’attestation</span>
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="outline"
                            className="text-xs shrink-0"
                            onClick={() => handleGenerateAttestation(inscription.id)}
                          >
                            <Download size={14} className="mr-1.5 text-accent shrink-0" />
                            <span className="whitespace-nowrap">Générer attestation</span>
                          </Button>
                        )}
                      </>
                    ) : (
                      <span className="text-xs text-text-secondary py-2">
                        Marquer présent d&apos;abord
                      </span>
                    )}
                    <Button
                      variant="danger"
                      onClick={() => handleDeleteInscription(inscription.id)}
                      className="text-xs shrink-0"
                      aria-label="Retirer de la session"
                    >
                      <UserMinus size={14} className="mr-1.5 shrink-0" />
                      <span className="whitespace-nowrap">Retirer</span>
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-text-secondary mb-4">Aucun stagiaire inscrit pour cette session.</p>
            <p className="text-sm text-text-secondary">
              Utilisez la section "Ajouter des stagiaires" ci-dessus pour inscrire des stagiaires.
            </p>
          </div>
        )}
      </div>

      {session.statut !== 'terminee' && session.statut !== 'annulee' && (
        <div className="flex justify-end mt-6">
          <Button
            variant="outline"
            onClick={handleFinishSession}
          >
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
              date: session.date ? sessionDateToDatetimeLocalValue(session.date) : '',
              client: session.client || '',
              adresse: session.adresse || '',
              formateur_id: session.formateur_id || session.formateurs?.id || '',
              places_max: session.places_max || 20,
              statut: session.statut || 'planifiee',
              notes: session.notes || '',
            }}
            modules={modules}
            formateurs={formateurs}
            onSubmit={handleUpdateSession}
            onCancel={() => setIsEditModalOpen(false)}
          />
        )}
      </Modal>

      <ImportCSVToSessionModal
        isOpen={isImportCSVOpen}
        onClose={() => setIsImportCSVOpen(false)}
        sessionId={session?.id || (Array.isArray(params.id) ? params.id[0] : (params.id as string)) || ''}
        onSuccess={() => loadSession()}
      />
    </div>
  )
}
