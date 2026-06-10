'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Button from '@/components/Button'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'

interface Inscription {
  id: string
  evaluation?: number
  commentaire?: string
  stagiaires?: {
    nom: string
    prenom: string
  }
  sessions?: {
    date: string
    modules?: {
      titre: string
      code: string
    }
  }
}

export default function EvaluationPage() {
  const params = useParams()
  const router = useRouter()
  const [inscription, setInscription] = useState<Inscription | null>(null)
  const [loading, setLoading] = useState(true)
  const [evaluation, setEvaluation] = useState(5)
  const [commentaire, setCommentaire] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    fetch(`/api/evaluations/${params.token}`)
      .then(res => res.json())
      .then(data => {
        if (data.error) {
          alert('Token invalide')
          return
        }
        setInscription(data.inscription)
        if (data.inscription.evaluation) {
          setEvaluation(data.inscription.evaluation)
          setCommentaire(data.inscription.commentaire || '')
          setSubmitted(true)
        }
        setLoading(false)
      })
      .catch(error => {
        console.error('Erreur:', error)
        setLoading(false)
      })
  }, [params.token])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      const res = await fetch(`/api/evaluations/${params.token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ evaluation, commentaire }),
      })

      if (!res.ok) {
        const error = await res.json()
        alert(error.error || 'Erreur lors de l\'enregistrement')
        return
      }

      setSubmitted(true)
    } catch (error) {
      console.error('Erreur:', error)
      alert('Erreur lors de l\'enregistrement')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="text-center text-text-secondary">Chargement...</div>
      </div>
    )
  }

  if (!inscription) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="text-center text-ringenwald-red">Token invalide</div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="bg-card border border-ringenwald-red/20 rounded-lg p-6 shadow-lg shadow-ringenwald-red/5">
        <h1 className="text-2xl font-bold text-white mb-6">
          Évaluation de la formation
        </h1>

        <div className="mb-6">
          <p className="text-text-secondary mb-2">
            <strong>Stagiaire:</strong> {inscription.stagiaires?.prenom} {inscription.stagiaires?.nom}
          </p>
          <p className="text-text-secondary mb-2">
            <strong>Formation:</strong> {inscription.sessions?.modules?.code} - {inscription.sessions?.modules?.titre}
          </p>
          {inscription.sessions?.date && (
            <p className="text-text-secondary">
              <strong>Date:</strong> {format(new Date(inscription.sessions.date), 'dd MMMM yyyy', { locale: fr })}
            </p>
          )}
        </div>

        {submitted ? (
          <div className="bg-accent/20 border border-accent/50 rounded-lg p-4 mb-6">
            <p className="text-accent font-medium">Merci ! Votre évaluation a été enregistrée.</p>
            {inscription.evaluation && (
              <p className="text-text-secondary mt-2">
                Note: {inscription.evaluation}/10
              </p>
            )}
            {inscription.commentaire && (
              <p className="text-text-secondary mt-2">
                Commentaire: {inscription.commentaire}
              </p>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-2">
                Note (1-10) *
              </label>
              <input
                type="number"
                min="1"
                max="10"
                required
                value={evaluation}
                onChange={(e) => setEvaluation(parseInt(e.target.value))}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-text-secondary mb-2">
                Commentaire
              </label>
              <textarea
                value={commentaire}
                onChange={(e) => setCommentaire(e.target.value)}
                rows={6}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                placeholder="Votre avis sur la formation..."
              />
            </div>

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Enregistrement...' : 'Envoyer l\'évaluation'}
            </Button>
          </form>
        )}
      </div>
    </div>
  )
}
