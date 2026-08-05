'use client'

import { useState, FormEvent, useEffect } from 'react'
import Button from './Button'
import { SESSION_MAX_PLACES, clampSessionPlaces } from '@/lib/sessionConstants'
import {
  datetimeLocalParisToIso,
  formatSessionDateTimeLineParis,
  sessionDateToDatetimeLocalValue,
} from '@/lib/sessionDateParis'

const inputClass =
  'w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent'

/** Affiche HH:mm en format français (ex. 16h15). */
function formatTimeFrenchDisplay(time: string): string {
  const [hour = '', minute = ''] = time.split(':')
  if (!hour) return ''
  return `${hour}h${minute || '00'}`
}

/** Parse 16h15, 16:15, 16 h 15, 9h5 → HH:mm ou null. */
function parseFrenchTimeInput(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase().replace(/\s+/g, '')
  if (!trimmed) return null

  const colonMatch = trimmed.match(/^(\d{1,2}):(\d{1,2})$/)
  if (colonMatch) {
    const hour = parseInt(colonMatch[1], 10)
    const minute = parseInt(colonMatch[2], 10)
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
    }
    return null
  }

  const hMatch = trimmed.match(/^(\d{1,2})h(\d{1,2})?$/)
  if (hMatch) {
    const hour = parseInt(hMatch[1], 10)
    const minute = hMatch[2] !== undefined ? parseInt(hMatch[2], 10) : 0
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
    }
  }

  return null
}

function splitSessionDatetime(value: string): { date: string; time: string } {
  const local = sessionDateToDatetimeLocalValue(value) || value
  if (!local || !local.includes('T')) return { date: '', time: '09:00' }
  const [date, time = '09:00'] = local.split('T')
  return { date, time: time.slice(0, 5) }
}

function combineSessionDatetime(date: string, time: string): string {
  if (!date) return ''
  return `${date}T${time || '09:00'}`
}

function toStoredSessionDate(localValue: string): string {
  if (!localValue) return ''
  return datetimeLocalParisToIso(localValue)
}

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
    date: sessionDateToDatetimeLocalValue(initialData?.date || '') || '',
    client: initialData?.client || '',
    adresse: initialData?.adresse || '',
    formateur_id: initialData?.formateur_id || '',
    places_max: clampSessionPlaces(initialData?.places_max),
    statut: initialData?.statut || 'planifiee',
    notes: initialData?.notes || '',
  })
  const [formateurs, setFormateurs] = useState<Formateur[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [timeError, setTimeError] = useState<string | null>(null)

  const { date: datePart, time: timePart } = splitSessionDatetime(formData.date)
  const [timeInput, setTimeInput] = useState(() => formatTimeFrenchDisplay(timePart))
  const localDatetime = combineSessionDatetime(datePart, parseFrenchTimeInput(timeInput) || timePart)
  const datePreview =
    localDatetime && datePart ? formatSessionDateTimeLineParis(toStoredSessionDate(localDatetime)) : null

  const applyTimeInput = (raw: string): boolean => {
    const parsed = parseFrenchTimeInput(raw)
    if (!parsed) {
      setTimeError('Heure invalide — ex. 16h15 ou 16:15')
      return false
    }
    setTimeError(null)
    setTimeInput(formatTimeFrenchDisplay(parsed))
    setFormData((prev) => ({
      ...prev,
      date: combineSessionDatetime(splitSessionDatetime(prev.date).date, parsed),
    }))
    return true
  }
  
  useEffect(() => {
    fetch('/api/formateurs')
      .then(res => res.json())
      .then(data => setFormateurs(data.formateurs || []))
      .catch(console.error)
  }, [])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const parsedTime = parseFrenchTimeInput(timeInput)
    if (!parsedTime) {
      setTimeError('Heure invalide — ex. 16h15 ou 16:15')
      return
    }
    const payload: SessionFormData = {
      ...formData,
      date: toStoredSessionDate(combineSessionDatetime(datePart, parsedTime)),
    }
    setIsSubmitting(true)
    try {
      await onSubmit(payload)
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
            type="date"
            lang="fr-FR"
            required
            value={datePart}
            onChange={(e) =>
              setFormData({ ...formData, date: combineSessionDatetime(e.target.value, timePart) })
            }
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Heure *
          </label>
          <input
            type="text"
            required
            inputMode="numeric"
            placeholder="16h15"
            value={timeInput}
            onChange={(e) => {
              setTimeError(null)
              setTimeInput(e.target.value)
            }}
            onBlur={() => {
              if (!timeInput.trim()) return
              if (!applyTimeInput(timeInput)) {
                setTimeInput(formatTimeFrenchDisplay(timePart))
              }
            }}
            className={`${inputClass}${timeError ? ' border-ringenwald-red focus:ring-ringenwald-red' : ''}`}
            aria-invalid={!!timeError}
            aria-describedby={timeError ? 'session-time-error' : undefined}
          />
          {timeError && (
            <p id="session-time-error" className="text-xs text-ringenwald-red mt-1">
              {timeError}
            </p>
          )}
        </div>
        {datePreview && (
          <div className="md:col-span-2">
            <p className="text-sm text-accent">{datePreview}</p>
          </div>
        )}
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
