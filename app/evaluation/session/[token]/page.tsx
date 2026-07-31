'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import Button from '@/components/Button'

interface SessionInfo {
  id: string
  date: string
  client: string
  adresse?: string
  module?: { code: string; titre: string }
}

export default function SessionQuestionnairePage() {
  const params = useParams()
  const router = useRouter()
  const token = params.token as string

  const [session, setSession] = useState<SessionInfo | null>(null)
  const [responseCount, setResponseCount] = useState(0)
  const [inscriptionsCount, setInscriptionsCount] = useState(0)
  const [spotsRemaining, setSpotsRemaining] = useState(0)
  const [loading, setLoading] = useState(true)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/evaluations/session/${token}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          setError(data.error)
          return
        }
        setSession(data.session)
        setResponseCount(data.responseCount ?? 0)
        setInscriptionsCount(data.inscriptionsCount ?? 0)
        setSpotsRemaining(data.spotsRemaining ?? 0)
      })
      .catch(() => setError('Impossible de charger la session'))
      .finally(() => setLoading(false))
  }, [token])

  const handleStart = async () => {
    setStarting(true)
    setError(null)
    try {
      const res = await fetch(`/api/evaluations/session/${token}/start`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Impossible de démarrer le questionnaire')
        return
      }
      setResponseCount(data.responseCount ?? responseCount)
      setInscriptionsCount(data.inscriptionsCount ?? inscriptionsCount)
      setSpotsRemaining(data.spotsRemaining ?? spotsRemaining)
      router.push(`/evaluation/${data.token}`)
    } catch {
      setError('Impossible de démarrer le questionnaire')
    } finally {
      setStarting(false)
    }
  }

  const sessionFull = spotsRemaining <= 0 && inscriptionsCount > 0

  if (loading) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 text-center text-text-secondary">
        Chargement…
      </div>
    )
  }

  if (error && !session) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <div className="bg-card border border-ringenwald-red/30 rounded-lg p-8 text-center">
          <p className="text-ringenwald-red">{error ?? 'Lien invalide'}</p>
        </div>
      </div>
    )
  }

  if (!session) {
    return null
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-8 sm:py-12">
      <div className="text-center mb-8">
        <img
          src="/logo-ringenwald.svg"
          alt="Ringenwald Incendie"
          className="h-12 w-auto mx-auto mb-4 object-contain"
        />
        <h1 className="text-xl font-bold text-white">Questionnaire de satisfaction</h1>
        <p className="text-accent text-sm font-medium mt-2">
          {session.module?.code} — {session.module?.titre}
        </p>
        <p className="text-text-secondary text-sm mt-1">
          {format(new Date(session.date), 'dd MMMM yyyy', { locale: fr })}
          {session.client ? ` · ${session.client}` : ''}
        </p>
      </div>

      <div className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg">
        <p className="text-text-primary text-sm mb-2">
          Votre retour est <strong>anonyme</strong> : aucun nom n&apos;est enregistré ni associé à vos
          réponses.
        </p>
        <p className="text-text-secondary text-xs mb-4">
          <strong>1 questionnaire par personne inscrite</strong> à cette session (
          {responseCount}/{inscriptionsCount} déjà reçu{responseCount !== 1 ? 's' : ''}).
        </p>

        {sessionFull ? (
          <p className="text-accent text-sm text-center py-3 bg-accent/10 border border-accent/30 rounded-lg mb-4">
            Tous les questionnaires ont été remplis pour cette session. Merci !
          </p>
        ) : inscriptionsCount === 0 ? (
          <p className="text-text-secondary text-sm text-center py-3 mb-4">
            Aucun stagiaire inscrit sur cette session pour le moment.
          </p>
        ) : null}

        {error && (
          <p className="text-sm text-ringenwald-red bg-ringenwald-red/10 border border-ringenwald-red/30 rounded-lg px-4 py-3 mb-4">
            {error}
          </p>
        )}

        <Button
          type="button"
          className="w-full"
          disabled={starting || sessionFull || inscriptionsCount === 0}
          onClick={handleStart}
        >
          {starting ? 'Ouverture…' : 'Répondre au questionnaire'}
        </Button>

        <p className="text-xs text-text-secondary text-center mt-4">Environ 2 minutes · sans connexion</p>
      </div>
    </div>
  )
}
