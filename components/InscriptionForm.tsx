'use client'

import { useState, FormEvent } from 'react'
import Button from './Button'

interface InscriptionFormData {
  stagiaire_id: string
  session_id: string
  statut: string
}

interface Stagiaire {
  id: string
  nom: string
  prenom: string
  email: string
}

interface Session {
  id: string
  module: {
    titre: string
    code: string
  }
  date: string
}

interface InscriptionFormProps {
  initialData?: Partial<InscriptionFormData>
  stagiaires: Stagiaire[]
  sessions: Session[]
  onSubmit: (data: InscriptionFormData) => Promise<void>
  onCancel: () => void
}

export default function InscriptionForm({ 
  initialData, 
  stagiaires, 
  sessions, 
  onSubmit, 
  onCancel 
}: InscriptionFormProps) {
  const [formData, setFormData] = useState<InscriptionFormData>({
    stagiaire_id: initialData?.stagiaire_id || '',
    session_id: initialData?.session_id || '',
    statut: initialData?.statut || 'inscrit',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    try {
      await onSubmit(formData)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Stagiaire *
          </label>
          <select
            required
            value={formData.stagiaire_id}
            onChange={(e) => setFormData({ ...formData, stagiaire_id: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="">Sélectionner un stagiaire</option>
            {stagiaires.map(stagiaire => (
              <option key={stagiaire.id} value={stagiaire.id}>
                {stagiaire.prenom} {stagiaire.nom} ({stagiaire.email})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Session *
          </label>
          <select
            required
            value={formData.session_id}
            onChange={(e) => setFormData({ ...formData, session_id: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="">Sélectionner une session</option>
            {sessions.map(session => (
              <option key={session.id} value={session.id}>
                {session.module.code} - {new Date(session.date).toLocaleDateString()}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Statut *
          </label>
          <select
            required
            value={formData.statut}
            onChange={(e) => setFormData({ ...formData, statut: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="inscrit">Inscrit</option>
            <option value="confirme">Confirmé</option>
            <option value="annule">Annulé</option>
            <option value="attente">En attente</option>
          </select>
        </div>
      </div>
      <div className="flex justify-end space-x-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Enregistrement...' : 'Enregistrer'}
        </Button>
      </div>
    </form>
  )
}
