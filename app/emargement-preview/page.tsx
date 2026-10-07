'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import Button from '@/components/Button'
import { fillEmargementTemplate } from '@/lib/fillEmargementTemplate'
import {
  EmargementPositions,
  DEFAULT_EMARGEMENT_POSITIONS,
  mergeEmargementPositions,
  SAMPLE_EMARGEMENT_DATA,
} from '@/lib/emargementPositions'

const FIELD_LABELS: Record<Exclude<keyof EmargementPositions, 'table'>, string> = {
  formation: 'Formation',
  duree: 'Durée',
  client: 'Client',
  adresse: 'Adresse',
  date: 'Date',
  horaire: 'Horaire (début - fin)',
  formateur: 'Nom du formateur',
}

export default function EmargementPreviewPage() {
  const [positions, setPositions] = useState<EmargementPositions>(DEFAULT_EMARGEMENT_POSITIONS)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(true)

  const generatePreview = useCallback(async (currentPositions: EmargementPositions) => {
    const templateRes = await fetch('/templates/emargement_template.pdf')
    const templateBytes = await templateRes.arrayBuffer()
    const pdfBytes = await fillEmargementTemplate(
      templateBytes,
      SAMPLE_EMARGEMENT_DATA,
      currentPositions
    )

    const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' })
    const url = URL.createObjectURL(blob)
    setPdfUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return url
    })
  }, [])

  useEffect(() => {
    fetch('/api/emargement-positions')
      .then((res) => res.json())
      .then((data) => {
        if (data.positions) setPositions(mergeEmargementPositions(data.positions))
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (loading) return
    const timeout = setTimeout(() => {
      generatePreview(positions).catch(console.error)
    }, 200)
    return () => clearTimeout(timeout)
  }, [positions, loading, generatePreview])

  const updateField = (
    field: Exclude<keyof EmargementPositions, 'table'>,
    key: 'x' | 'y' | 'fontSize',
    value: number
  ) => {
    setSaved(false)
    setPositions((prev) => ({
      ...prev,
      [field]: { ...prev[field], [key]: value },
    }))
  }

  const updateTable = (
    key: 'startY' | 'rowHeight' | 'fontSize' | 'nomX' | 'prenomX',
    value: number
  ) => {
    setSaved(false)
    setPositions((prev) => ({
      ...prev,
      table: {
        ...prev.table,
        ...(key === 'startY' || key === 'rowHeight' || key === 'fontSize' ? { [key]: value } : {}),
        ...(key === 'nomX' ? { nom: { ...prev.table.nom, x: value } } : {}),
        ...(key === 'prenomX' ? { prenom: { ...prev.table.prenom, x: value } } : {}),
      },
    }))
  }

  const handleSave = async () => {
    setSaving(true)
    setSaved(false)
    try {
      const res = await fetch('/api/emargement-positions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ positions }),
      })
      if (!res.ok) throw new Error('Échec sauvegarde')
      setSaved(true)
    } catch (error) {
      console.error(error)
      alert('Erreur lors de la sauvegarde')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8 text-text-secondary">
        Chargement de l&apos;aperçu...
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Réglage feuille d&apos;émargement</h1>
          <p className="text-sm text-text-secondary mt-1">
            Ajustez les positions : l&apos;aperçu se met à jour automatiquement.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/attestation-preview">
            <Button variant="outline">Réglage attestations</Button>
          </Link>
          <Link href="/sessions">
            <Button variant="outline">Retour aux sessions</Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4 max-h-[80vh] overflow-y-auto pr-2">
          {(Object.keys(FIELD_LABELS) as Array<Exclude<keyof EmargementPositions, 'table'>>).map((field) => (
            <div key={field} className="bg-card border border-border rounded-lg p-4">
              <h3 className="text-sm font-medium text-text-primary mb-3">{FIELD_LABELS[field]}</h3>
              <div className="space-y-3">
                <label className="block text-xs text-text-secondary">
                  Horizontal (X) : {positions[field].x}
                  <div className="flex gap-2 mt-1">
                    <input
                      type="range"
                      min={0}
                      max={550}
                      value={positions[field].x}
                      onChange={(e) => updateField(field, 'x', Number(e.target.value))}
                      className="flex-1 accent-accent"
                    />
                    <input
                      type="number"
                      min={0}
                      max={550}
                      value={positions[field].x}
                      onChange={(e) => updateField(field, 'x', Number(e.target.value))}
                      className="w-16 px-2 py-1 text-xs bg-background border border-border rounded text-text-primary"
                    />
                  </div>
                </label>
                <label className="block text-xs text-text-secondary">
                  Vertical (Y) : {positions[field].y}
                  <div className="flex gap-2 mt-1">
                    <input
                      type="range"
                      min={50}
                      max={820}
                      value={positions[field].y}
                      onChange={(e) => updateField(field, 'y', Number(e.target.value))}
                      className="flex-1 accent-accent"
                    />
                    <input
                      type="number"
                      min={50}
                      max={820}
                      value={positions[field].y}
                      onChange={(e) => updateField(field, 'y', Number(e.target.value))}
                      className="w-16 px-2 py-1 text-xs bg-background border border-border rounded text-text-primary"
                    />
                  </div>
                </label>
                <label className="block text-xs text-text-secondary">
                  Taille du texte : {positions[field].fontSize ?? 11}
                  <input
                    type="range"
                    min={8}
                    max={16}
                    value={positions[field].fontSize ?? 11}
                    onChange={(e) => updateField(field, 'fontSize', Number(e.target.value))}
                    className="w-full mt-1 accent-ringenwald-red"
                  />
                </label>
              </div>
            </div>
          ))}

          <div className="bg-card border border-border rounded-lg p-4">
            <h3 className="text-sm font-medium text-text-primary mb-3">Tableau des stagiaires</h3>
            <div className="space-y-3">
              <label className="block text-xs text-text-secondary">
                Début du tableau (Y) : {positions.table.startY}
                <input
                  type="range"
                  min={300}
                  max={450}
                  value={positions.table.startY}
                  onChange={(e) => updateTable('startY', Number(e.target.value))}
                  className="w-full mt-1 accent-accent"
                />
              </label>
              <label className="block text-xs text-text-secondary">
                Hauteur de ligne : {positions.table.rowHeight}
                <input
                  type="range"
                  min={18}
                  max={40}
                  value={positions.table.rowHeight}
                  onChange={(e) => updateTable('rowHeight', Number(e.target.value))}
                  className="w-full mt-1 accent-accent"
                />
              </label>
              <label className="block text-xs text-text-secondary">
                Colonne Nom (X) : {positions.table.nom.x}
                <input
                  type="range"
                  min={50}
                  max={250}
                  value={positions.table.nom.x}
                  onChange={(e) => updateTable('nomX', Number(e.target.value))}
                  className="w-full mt-1 accent-accent"
                />
              </label>
              <label className="block text-xs text-text-secondary">
                Colonne Prénom (X) : {positions.table.prenom.x}
                <input
                  type="range"
                  min={200}
                  max={400}
                  value={positions.table.prenom.x}
                  onChange={(e) => updateTable('prenomX', Number(e.target.value))}
                  className="w-full mt-1 accent-accent"
                />
              </label>
              <label className="block text-xs text-text-secondary">
                Taille du texte tableau : {positions.table.fontSize ?? 11}
                <input
                  type="range"
                  min={8}
                  max={16}
                  value={positions.table.fontSize ?? 11}
                  onChange={(e) => updateTable('fontSize', Number(e.target.value))}
                  className="w-full mt-1 accent-ringenwald-red"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Enregistrement...' : 'Enregistrer pour toutes les feuilles'}
            </Button>
            <Button variant="outline" onClick={() => { setPositions(DEFAULT_EMARGEMENT_POSITIONS); setSaved(false) }}>
              Réinitialiser
            </Button>
            {saved && (
              <p className="text-sm text-accent text-center">
                Positions enregistrées.
              </p>
            )}
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="bg-card border border-border rounded-lg p-4 sticky top-24">
            <h2 className="text-sm font-medium text-text-secondary mb-3">Aperçu en direct</h2>
            {pdfUrl ? (
              <iframe
                src={pdfUrl}
                title="Aperçu émargement"
                className="w-full h-[800px] rounded border border-border bg-white"
              />
            ) : (
              <div className="w-full h-[800px] flex items-center justify-center text-text-secondary">
                Génération de l&apos;aperçu...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
