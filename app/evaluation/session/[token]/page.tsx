'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import Button from '@/components/Button'

interface Participant {
  id: string
  prenom: string
  nom: string
  entreprise?: string | null
  evaluationToken: string
  submitted: boolean
}

interface SessionInfo {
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
  const [participants, setParticipants] = useState<Participant[]>([])
  const [loading, setLoading] = useState(true)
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
        setParticipants(data.participants ?? [])
      })
      .catch(() => setError('Impossible de charger la session'))
      .finally(() => setLoading(false))
  }, [token])

  if (loading) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 text-center text-text-secondary">
        Chargement…
      </div>
    )
  }

  if (error || !session) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <div className="bg-card border border-ringenwald-red/30 rounded-lg p-8 text-center">
          <p className="text-ringenwald-red">{error ?? 'Lien invalide'}</p>
        </div>
      </div>
    )
  }

  const pending = participants.filter((p) => !p.submitted)
  const done = participants.filter((p) => p.submitted)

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
        <p className="text-text-primary text-sm mb-4">
          Sélectionnez <strong>votre nom</strong> pour accéder au questionnaire (2 min, sans connexion).
        </p>

        {pending.length === 0 && done.length > 0 ? (
          <p className="text-accent text-sm text-center py-4">
            Tous les participants inscrits ont déjà répondu. Merci !
          </p>
        ) : (
          <div className="space-y-2">
            {pending.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => router.push(`/evaluation/${p.evaluationToken}`)}
                className="w-full text-left p-4 rounded-lg border border-border bg-background hover:border-accent hover:bg-accent/5 transition-colors"
              >
                <p className="font-medium text-text-primary">
                  {p.prenom} {p.nom}
                </p>
                {p.entreprise && (
                  <p className="text-xs text-text-secondary mt-0.5">{p.entreprise}</p>
                )}
              </button>
            ))}
          </div>
        )}

        {done.length > 0 && pending.length > 0 && (
          <div className="mt-6 pt-4 border-t border-border">
            <p className="text-xs text-text-secondary mb-2">Déjà répondu :</p>
            <ul className="text-xs text-text-secondary space-y-1">
              {done.map((p) => (
                <li key={p.id}>
                  ✓ {p.prenom} {p.nom}
                </li>
              ))}
            </ul>
          </div>
        )}

        {done.length > 0 && pending.length === 0 && (
          <Button
            variant="outline"
            className="w-full mt-4"
            onClick={() => router.push(`/evaluation/${done[0].evaluationToken}`)}
          >
            Voir ma réponse
          </Button>
        )}
      </div>
    </div>
  )
}
