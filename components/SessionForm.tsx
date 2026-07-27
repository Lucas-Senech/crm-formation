'use client'

import { useState, FormEvent, useEffect } from 'react'
import Button from './Button'
import { SESSION_MAX_PLACES, clampSessionPlaces } from '@/lib/sessionConstants'

interface Formateur {
  id: string
  nom: string
  prenom: string
}

interface SessionFormData {
  module_id: string
  date: string
  client: string
  adresse: string
  formateur_id: string
  places_max: number
  statut: string
  notes: string
}

interface Module {
  id: string
  titre: string
  code: string
}

interface SessionFormProps {
  initialData?: Partial<SessionFormData>
  modules: Module[]
  onSubmit: (data: SessionFormData) => Promise<void>
  onCancel: () => void
}

export default function SessionForm({ initialData, modules, onSubmit, onCancel }: SessionFormProps) {
  const [formData, setFormData] = useState<SessionFormData>({
    module_id: initialData?.module_id || '',
    date: initialData?.date || '',
    client: initialData?.client || '',
    adresse: initialData?.adresse || '',
    formateur_id: initialData?.formateur_id || '',
    places_max: clampSessionPlaces(initialData?.places_max),
    statut: initialData?.statut || 'planifiee',
    notes: initialData?.notes || '',
  })
  const [formateurs, setFormateurs] = useState<Formateur[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  useEffect(() => {
    fetch('/api/formateurs')
      .then(res => res.json())
      .then(data => setFormateurs(data.formateurs || []))
      .catch(console.error)
  }, [])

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
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Module *
          </label>
          <select
            required
            value={formData.module_id}
            onChange={(e) => setFormData({ ...formData, module_id: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="">Sélectionner un module</option>
            {modules.map(module => (
              <option key={module.id} value={module.id}>
                {module.code} - {module.titre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Date *
          </label>
          <input
            type="datetime-local"
            required
            value={formData.date}
            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Client *
          </label>
          <input
            type="text"
            required
            value={formData.client}
            onChange={(e) => setFormData({ ...formData, client: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Adresse *
          </label>
          <input
            type="text"
            required
            value={formData.adresse}
            onChange={(e) => setFormData({ ...formData, adresse: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Formateur
          </label>
          <select
            value={formData.formateur_id}
            onChange={(e) => setFormData({ ...formData, formateur_id: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="">Aucun formateur</option>
            {formateurs.map(formateur => (
              <option key={formateur.id} value={formateur.id}>
                {formateur.prenom} {formateur.nom}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Stagiaires admissibles (maximum {SESSION_MAX_PLACES}) *
          </label>
          <input
            type="number"
            required
            min="1"
            max={SESSION_MAX_PLACES}
            value={formData.places_max}
            onChange={(e) =>
              setFormData({
                ...formData,
                places_max: clampSessionPlaces(parseInt(e.target.value, 10)),
              })
            }
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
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
            <option value="planifiee">Planifiée</option>
            <option value="terminee">Terminée</option>
            <option value="annulee">Annulée</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Notes
          </label>
          <textarea
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            rows={4}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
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
