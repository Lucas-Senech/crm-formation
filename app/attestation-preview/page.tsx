'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import Button from '@/components/Button'
import { fillAttestationTemplate } from '@/lib/fillAttestationTemplate'
import {
  AttestationPositions,
  DEFAULT_ATTESTATION_POSITIONS,
  mergeAttestationPositions,
  SAMPLE_ATTESTATION_DATA,
} from '@/lib/attestationPositions'

const FIELD_LABELS: Record<keyof AttestationPositions, string> = {
  stagiaire: 'Nom du stagiaire',
  formation: 'Formation',
  dateSession: 'Date de session',
  adresse: 'Adresse',
  client: 'Client',
  formateur: 'Formateur',
  fonction: 'Fonction (fiche stagiaire)',
  notes: 'Notes (fiche stagiaire)',
  dateDelivrance: 'Date de délivrance',
}

export default function AttestationPreviewPage() {
  const [positions, setPositions] = useState<AttestationPositions>(DEFAULT_ATTESTATION_POSITIONS)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(true)

  const generatePreview = useCallback(async (currentPositions: AttestationPositions) => {
    const [templateRes, playfairRes] = await Promise.all([
      fetch('/templates/attestation_template.pdf'),
      fetch('/fonts/PlayfairDisplay-Bold.ttf'),
    ])

    const templateBytes = await templateRes.arrayBuffer()
    const playfairFontBytes = playfairRes.ok
      ? new Uint8Array(await playfairRes.arrayBuffer())
      : undefined

    const pdfBytes = await fillAttestationTemplate(
      templateBytes,
      SAMPLE_ATTESTATION_DATA,
      currentPositions,
      { playfairFontBytes }
    )

    const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' })
    const url = URL.createObjectURL(blob)
    setPdfUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return url
    })
  }, [])

  useEffect(() => {
    fetch('/api/attestation-positions')
      .then((res) => res.json())
      .then((data) => {
        if (data.positions) setPositions(mergeAttestationPositions(data.positions))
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

  const updatePosition = (
    field: keyof AttestationPositions,
    key: 'x' | 'y' | 'fontSize',
    value: number
  ) => {
    setSaved(false)
    setPositions((prev) => ({
      ...prev,
      [field]: { ...prev[field], [key]: value },
    }))
  }

  const handleSave = async () => {
    setSaving(true)
    setSaved(false)
    try {
      const res = await fetch('/api/attestation-positions', {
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

  const handleReset = () => {
    setPositions(DEFAULT_ATTESTATION_POSITIONS)
    setSaved(false)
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
          <h1 className="text-2xl font-bold text-text-primary">Réglage des attestations</h1>
          <p className="text-sm text-text-secondary mt-1">
            Ajustez les positions : l&apos;aperçu se met à jour automatiquement.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/emargement-preview">
            <Button variant="outline">Réglage émargement</Button>
          </Link>
          <Link href="/sessions">
            <Button variant="outline">Retour aux sessions</Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4">
          {(Object.keys(FIELD_LABELS) as Array<keyof AttestationPositions>).map((field) => (
            <div key={field} className="bg-card border border-border rounded-lg p-4">
              <h3 className="text-sm font-medium text-text-primary mb-3">{FIELD_LABELS[field]}</h3>
              <div className="space-y-3">
                <label className="block text-xs text-text-secondary">
                  Horizontal (X) : {positions[field].x}
                  <input
                    type="range"
                    min={0}
                    max={800}
                    value={positions[field].x}
                    onChange={(e) => updatePosition(field, 'x', Number(e.target.value))}
                    className="w-full mt-1 accent-accent"
                  />
                </label>
                <label className="block text-xs text-text-secondary">
                  Vertical (Y) : {positions[field].y}
                  <input
                    type="range"
                    min={150}
                    max={500}
                    value={positions[field].y}
                    onChange={(e) => updatePosition(field, 'y', Number(e.target.value))}
                    className="w-full mt-1 accent-accent"
                  />
                </label>
                {field === 'stagiaire' && (
                  <label className="block text-xs text-text-secondary">
                    Taille du texte : {positions.stagiaire.fontSize ?? 13}
                    <input
                      type="range"
                      min={10}
                      max={40}
                      value={positions.stagiaire.fontSize ?? 13}
                      onChange={(e) => updatePosition('stagiaire', 'fontSize', Number(e.target.value))}
                      className="w-full mt-1 accent-ringenwald-red"
                    />
                  </label>
                )}
              </div>
            </div>
          ))}

          <div className="flex flex-col gap-2">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Enregistrement...' : 'Enregistrer pour toutes les attestations'}
            </Button>
            <Button variant="outline" onClick={handleReset}>
              Réinitialiser
            </Button>
            {saved && (
              <p className="text-sm text-accent text-center">
                Positions enregistrées. Les prochaines attestations utiliseront ce réglage.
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
                title="Aperçu attestation"
                className="w-full h-[600px] rounded border border-border bg-white"
              />
            ) : (
              <div className="w-full h-[600px] flex items-center justify-center text-text-secondary">
                Génération de l&apos;aperçu...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
