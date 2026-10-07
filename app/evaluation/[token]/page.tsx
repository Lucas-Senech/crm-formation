'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Button from '@/components/Button'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import {
  FORMATION_QUESTIONNAIRE,
  emptyQuestionnaireReponses,
  formatQuestionnaireAnswerForDisplay,
  isQuestionVisible,
  type QuestionnaireReponses,
} from '@/lib/formationQuestionnaire'

interface Inscription {
  id: string
  evaluation?: number
  commentaire?: string
  questionnaire_reponses?: QuestionnaireReponses | null
  questionnaire_submitted_at?: string | null
  stagiaires?: {
    nom: string
    prenom: string
  }
  sessions?: {
    date: string
    client?: string
    modules?: {
      titre: string
      code: string
    }
  }
}

export default function EvaluationPage() {
  const params = useParams()
  const token = params.token as string

  const [inscription, setInscription] = useState<Inscription | null>(null)
  const [loading, setLoading] = useState(true)
  const [reponses, setReponses] = useState<QuestionnaireReponses>(emptyQuestionnaireReponses())
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/evaluations/${token}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          setError(data.error)
          return
        }
        setInscription(data.inscription)
        if (data.inscription.questionnaire_submitted_at) {
          setSubmitted(true)
          if (data.inscription.questionnaire_reponses) {
            setReponses(data.inscription.questionnaire_reponses)
          }
        }
      })
      .catch(() => setError('Impossible de charger le questionnaire'))
      .finally(() => setLoading(false))
  }, [token])

  const updateReponse = (questionId: string, value: string | number | boolean | null) => {
    setReponses((prev) => {
      const next = { ...prev, [questionId]: value }
      if (questionId === 'recommandation' && value === true) {
        next.recommandation_pourquoi_non = ''
      }
      return next
    })
  }

  const renderQuestion = (question: (typeof FORMATION_QUESTIONNAIRE)[number]) => {
    if (!isQuestionVisible(question, reponses)) return null

    return (
      <div key={question.id}>
        <label className="block text-sm font-medium text-text-primary mb-2">
          {question.label}
          {question.required && <span className="text-ringenwald-red ml-1">*</span>}
        </label>

        {question.type === 'rating' && (
          <div className="flex items-center gap-4">
            <input
              type="range"
              min={question.min ?? 1}
              max={question.max ?? 5}
              step={1}
              required={question.required}
              value={Number(reponses[question.id] ?? question.min ?? 1)}
              onChange={(e) => updateReponse(question.id, parseInt(e.target.value, 10))}
              className="flex-1 accent-accent"
            />
            <span className="text-xl font-bold text-accent w-14 text-center">
              {reponses[question.id] ?? question.min}/{question.max ?? 5}
            </span>
          </div>
        )}

        {question.type === 'yesno' && (
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => updateReponse(question.id, true)}
              className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                reponses[question.id] === true
                  ? 'bg-accent text-white border-accent'
                  : 'border-border text-text-secondary hover:border-accent'
              }`}
            >
              Oui
            </button>
            <button
              type="button"
              onClick={() => updateReponse(question.id, false)}
              className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                reponses[question.id] === false
                  ? 'bg-ringenwald-red text-white border-ringenwald-red'
                  : 'border-border text-text-secondary hover:border-ringenwald-red'
              }`}
            >
              Non
            </button>
          </div>
        )}

        {question.type === 'text' && (
          <textarea
            value={String(reponses[question.id] ?? '')}
            onChange={(e) => updateReponse(question.id, e.target.value)}
            rows={question.rows ?? 3}
            placeholder={question.placeholder}
            required={question.required && isQuestionVisible(question, reponses)}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        )}
      </div>
    )
  }

  const renderQuestionnaireFields = (mode: 'form' | 'summary') => {
    let lastSection: string | undefined

    return FORMATION_QUESTIONNAIRE.map((question) => {
      if (!isQuestionVisible(question, reponses)) return null

      const sectionHeader =
        question.section && question.section !== lastSection ? (
          <h2
            key={`section-${question.section}`}
            className="text-lg font-semibold text-accent pt-2 border-t border-border first:border-t-0 first:pt-0"
          >
            {question.section}
          </h2>
        ) : null

      if (question.section) lastSection = question.section

      if (mode === 'summary') {
        return (
          <div key={question.id}>
            {sectionHeader}
            <div className="text-sm">
              <p className="text-text-secondary">{question.label || question.section}</p>
              <p className="text-text-primary mt-1">
                {formatQuestionnaireAnswerForDisplay(question, reponses[question.id])}
              </p>
            </div>
          </div>
        )
      }

      return (
        <div key={question.id} className="space-y-4">
          {sectionHeader}
          {renderQuestion(question)}
        </div>
      )
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      const res = await fetch(`/api/evaluations/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reponses }),
      })

      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Erreur lors de l\'enregistrement')
        return
      }

      setInscription(data.inscription)
      if (data.inscription.questionnaire_reponses) {
        setReponses(data.inscription.questionnaire_reponses)
      }
      setSubmitted(true)
    } catch {
      setError('Erreur lors de l\'enregistrement')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="text-center text-text-secondary">Chargement du questionnaire…</div>
      </div>
    )
  }

  if (error && !inscription) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="bg-card border border-ringenwald-red/30 rounded-lg p-8 text-center">
          <p className="text-ringenwald-red">{error}</p>
        </div>
      </div>
    )
  }

  if (!inscription) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="text-center text-ringenwald-red">Lien invalide</div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 sm:py-12">
      <div className="text-center mb-8">
        <img
          src="/logo-nav.png"
          alt="Ringenwald Incendie"
          width={460}
          height={410}
          className="h-24 w-auto mx-auto mb-6 object-contain"
        />
        <h1 className="text-2xl font-bold text-text-primary">Questionnaire de satisfaction</h1>
      </div>

      <div className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg shadow-accent/5">
        <div className="mb-6 pb-6 border-b border-border">
          <p className="text-accent text-sm font-medium">
            {inscription.sessions?.modules?.code} — {inscription.sessions?.modules?.titre}
          </p>
          {inscription.sessions?.date && (
            <p className="text-text-secondary text-sm mt-1">
              Session du {format(new Date(inscription.sessions.date), 'dd MMMM yyyy', { locale: fr })}
              {inscription.sessions.client ? ` · ${inscription.sessions.client}` : ''}
            </p>
          )}
        </div>

        {submitted ? (
          <div className="space-y-4">
            <div className="bg-accent/10 border border-accent/30 rounded-lg p-4">
              <p className="text-accent font-medium">Merci ! Votre retour a bien été enregistré.</p>
            </div>
            {renderQuestionnaireFields('summary')}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-8">
            {renderQuestionnaireFields('form')}

            {error && (
              <p className="text-sm text-ringenwald-red bg-ringenwald-red/10 border border-ringenwald-red/30 rounded-lg px-4 py-3">
                {error}
              </p>
            )}

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Envoi en cours…' : 'Envoyer mon retour'}
            </Button>
          </form>
        )}
      </div>

      <p className="text-center text-xs text-text-secondary mt-6">
        Ringenwald Incendie — réponses anonymes et confidentielles.
      </p>
    </div>
  )
}
