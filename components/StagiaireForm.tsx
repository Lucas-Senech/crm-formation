'use client'

import { useState, FormEvent } from 'react'
import Button from './Button'

interface StagiaireFormData {
  nom: string
  prenom: string
  entreprise: string
  fonction: string
  notes: string
}

interface StagiaireFormProps {
  initialData?: Partial<StagiaireFormData>
  onSubmit: (data: StagiaireFormData) => Promise<void>
  onCancel: () => void
}

export default function StagiaireForm({ initialData, onSubmit, onCancel }: StagiaireFormProps) {
  const [formData, setFormData] = useState<StagiaireFormData>({
    nom: initialData?.nom || '',
    prenom: initialData?.prenom || '',
    entreprise: initialData?.entreprise || '',
    fonction: initialData?.fonction || '',
    notes: initialData?.notes || '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<keyof StagiaireFormData, string>>>({})

  const validate = (): boolean => {
    const next: Partial<Record<keyof StagiaireFormData, string>> = {}
    if (!formData.nom?.trim()) next.nom = 'Le nom est requis.'
    if (!formData.prenom?.trim()) next.prenom = 'Le prénom est requis.'
    if (!formData.entreprise?.trim()) next.entreprise = "L'entreprise est requise."
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setIsSubmitting(true)
    setErrors({})
    try {
      await onSubmit(formData)
    } finally {
      setIsSubmitting(false)
    }
  }

  const clearError = (field: keyof StagiaireFormData) => {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="stagiaire-nom" className="block text-sm font-medium text-text-secondary mb-1">
            Nom *
          </label>
          <input
            id="stagiaire-nom"
            type="text"
            required
            value={formData.nom}
            onChange={(e) => { setFormData({ ...formData, nom: e.target.value }); clearError('nom') }}
            className={`w-full px-3 py-2 bg-background border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent ${errors.nom ? 'border-red-500' : 'border-border'}`}
            aria-invalid={!!errors.nom}
            aria-describedby={errors.nom ? 'err-nom' : undefined}
          />
          {errors.nom && <p id="err-nom" className="text-red-500 text-xs mt-1">{errors.nom}</p>}
        </div>
        <div>
          <label htmlFor="stagiaire-prenom" className="block text-sm font-medium text-text-secondary mb-1">
            Prénom *
          </label>
          <input
            id="stagiaire-prenom"
            type="text"
            required
            value={formData.prenom}
            onChange={(e) => { setFormData({ ...formData, prenom: e.target.value }); clearError('prenom') }}
            className={`w-full px-3 py-2 bg-background border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent ${errors.prenom ? 'border-red-500' : 'border-border'}`}
            aria-invalid={!!errors.prenom}
            aria-describedby={errors.prenom ? 'err-prenom' : undefined}
          />
          {errors.prenom && <p id="err-prenom" className="text-red-500 text-xs mt-1">{errors.prenom}</p>}
        </div>
        <div>
          <label htmlFor="stagiaire-entreprise" className="block text-sm font-medium text-text-secondary mb-1">
            Entreprise *
          </label>
          <input
            id="stagiaire-entreprise"
            type="text"
            required
            value={formData.entreprise}
            onChange={(e) => { setFormData({ ...formData, entreprise: e.target.value }); clearError('entreprise') }}
            className={`w-full px-3 py-2 bg-background border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent ${errors.entreprise ? 'border-red-500' : 'border-border'}`}
            aria-invalid={!!errors.entreprise}
            aria-describedby={errors.entreprise ? 'err-entreprise' : undefined}
          />
          {errors.entreprise && <p id="err-entreprise" className="text-red-500 text-xs mt-1">{errors.entreprise}</p>}
        </div>
        <div className="md:col-span-2">
          <label htmlFor="stagiaire-fonction" className="block text-sm font-medium text-text-secondary mb-1">
            Fonction
          </label>
          <input
            id="stagiaire-fonction"
            type="text"
            value={formData.fonction}
            onChange={(e) => setFormData({ ...formData, fonction: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="stagiaire-notes" className="block text-sm font-medium text-text-secondary mb-1">
            Notes
          </label>
          <textarea
            id="stagiaire-notes"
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
