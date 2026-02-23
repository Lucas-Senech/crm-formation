'use client'

import { useState, FormEvent } from 'react'
import Button from './Button'

interface ModuleFormData {
  titre: string
  code: string
  description: string
  duree: number
  duree_unite: 'heures' | 'minutes'
  programme_pdf_url: string
  programme_ppt_url: string
  prix: number | null
  prerequis: string
  objectifs: string
  contenu: string
  duree_validite: number | null
  actif: boolean
}

interface ModuleFormProps {
  initialData?: Partial<ModuleFormData>
  onSubmit: (data: ModuleFormData) => Promise<void>
  onCancel: () => void
}

export default function ModuleForm({ initialData, onSubmit, onCancel }: ModuleFormProps) {
  // Convertir la durée stockée en minutes vers l'unité choisie pour l'affichage
  const getDisplayDuree = (dureeMinutes: number, unite: string) => {
    if (unite === 'heures') {
      return dureeMinutes / 60
    }
    return dureeMinutes
  }

  const initialUnite = (initialData as any)?.duree_unite || 'heures'
  const initialDuree = initialData?.duree ? getDisplayDuree(initialData.duree, initialUnite) : 0

  const [formData, setFormData] = useState<ModuleFormData>({
    titre: initialData?.titre || '',
    code: initialData?.code || '',
    description: initialData?.description || '',
    duree: initialDuree,
    duree_unite: initialUnite,
    programme_pdf_url: initialData?.programme_pdf_url || '',
    programme_ppt_url: (initialData as any)?.programme_ppt_url || '',
    prix: initialData?.prix || null,
    prerequis: initialData?.prerequis || '',
    objectifs: initialData?.objectifs || '',
    contenu: initialData?.contenu || '',
    duree_validite: initialData?.duree_validite || null,
    actif: initialData?.actif ?? true,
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
            Code *
          </label>
          <input
            type="text"
            required
            value={formData.code}
            onChange={(e) => setFormData({ ...formData, code: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Durée *
          </label>
          <div className="flex space-x-2">
            <input
              type="number"
              required
              min="0"
              step="0.5"
              value={formData.duree}
              onChange={(e) => setFormData({ ...formData, duree: parseFloat(e.target.value) || 0 })}
              className="flex-1 px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <select
              value={formData.duree_unite}
              onChange={(e) => setFormData({ ...formData, duree_unite: e.target.value as 'heures' | 'minutes' })}
              className="px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <option value="heures">Heures</option>
              <option value="minutes">Minutes</option>
            </select>
          </div>
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Titre *
          </label>
          <input
            type="text"
            required
            value={formData.titre}
            onChange={(e) => setFormData({ ...formData, titre: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Description
          </label>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            rows={3}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Prix (€)
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={formData.prix || ''}
            onChange={(e) => setFormData({ ...formData, prix: e.target.value ? parseFloat(e.target.value) : null })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Durée validité (mois)
          </label>
          <input
            type="number"
            min="0"
            value={formData.duree_validite || ''}
            onChange={(e) => setFormData({ ...formData, duree_validite: e.target.value ? parseInt(e.target.value) : null })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1">
            URL Programme PDF
          </label>
          <input
            type="url"
            value={formData.programme_pdf_url}
            onChange={(e) => setFormData({ ...formData, programme_pdf_url: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1">
            URL PowerPoint (PPT / PPTX)
          </label>
          <input
            type="url"
            placeholder="Lien vers votre fichier PowerPoint (Supabase, OneDrive, etc.)"
            value={formData.programme_ppt_url}
            onChange={(e) => setFormData({ ...formData, programme_ppt_url: e.target.value })}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Prérequis
          </label>
          <textarea
            value={formData.prerequis}
            onChange={(e) => setFormData({ ...formData, prerequis: e.target.value })}
            rows={2}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Objectifs
          </label>
          <textarea
            value={formData.objectifs}
            onChange={(e) => setFormData({ ...formData, objectifs: e.target.value })}
            rows={3}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Contenu
          </label>
          <textarea
            value={formData.contenu}
            onChange={(e) => setFormData({ ...formData, contenu: e.target.value })}
            rows={4}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div className="md:col-span-2">
          <label className="flex items-center space-x-2">
            <input
              type="checkbox"
              checked={formData.actif}
              onChange={(e) => setFormData({ ...formData, actif: e.target.checked })}
              className="w-4 h-4 text-accent bg-background border-border rounded focus:ring-accent"
            />
            <span className="text-sm font-medium text-text-secondary">Module actif</span>
          </label>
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
