'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, FileSpreadsheet, Filter, X } from 'lucide-react'
import Button from '@/components/Button'
import Link from 'next/link'
import {
  buildEvaluationFiltersQueryString,
  getCurrentYearRange,
  hasEvaluationFilters,
  matchesEvaluationFilters,
  type EvaluationFilters,
} from '@/lib/evaluationFilters'

interface Evaluation {
  id: string
  evaluation: number
  questionnaire_submitted_at?: string | null
  sessions?: {
    id: string
    date: string
    client: string
    module_id?: string
    modules?: {
      code: string
      titre: string
    }
  }
}

interface ModuleOption {
  id: string
  code: string
  titre: string
}

const emptyFilters = (): EvaluationFilters => ({})

function EvaluationsPageContent() {
  const searchParams = useSearchParams()
  const [evaluations, setEvaluations] = useState<Evaluation[]>([])
  const [modules, setModules] = useState<ModuleOption[]>([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [exportFilters, setExportFilters] = useState<EvaluationFilters>(() => {
    const sessionId = searchParams.get('session') || searchParams.get('session_id')
    return sessionId ? { sessionId } : emptyFilters()
  })

  useEffect(() => {
    loadEvaluations()
    loadModules()
  }, [])

  const loadEvaluations = async () => {
    try {
      const res = await fetch('/api/evaluations')
      const data = await res.json()
      setEvaluations(data.evaluations || [])
    } catch (error) {
      console.error('Erreur chargement retours:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadModules = async () => {
    try {
      const res = await fetch('/api/modules?actif=true')
      const data = await res.json()
      setModules(
        (data.modules || []).map((m: ModuleOption) => ({
          id: m.id,
          code: m.code,
          titre: m.titre,
        }))
      )
    } catch {
      /* liste formations optionnelle */
    }
  }

  const clientOptions = useMemo(() => {
    const clients = new Set<string>()
    for (const item of evaluations) {
      if (item.sessions?.client?.trim()) clients.add(item.sessions.client.trim())
    }
    return [...clients].sort((a, b) => a.localeCompare(b, 'fr'))
  }, [evaluations])

  const filteredCount = evaluations.filter((item) =>
    matchesEvaluationFilters(item, exportFilters)
  ).length

  const updateExportFilter = (patch: Partial<EvaluationFilters>) => {
    setExportFilters((prev) => {
      const next = { ...prev, ...patch }
      for (const key of Object.keys(patch) as (keyof EvaluationFilters)[]) {
        if (patch[key] === '' || patch[key] === undefined) {
          delete next[key]
        }
      }
      return next
    })
  }

  const resetExportFilters = () => setExportFilters(emptyFilters())

  const applyCurrentYear = () => {
    const { from, to } = getCurrentYearRange()
    setExportFilters((prev) => ({
      ...prev,
      sessionDateFrom: from,
      sessionDateTo: to,
    }))
  }

  const handleExportExcel = async () => {
    if (filteredCount === 0) {
      alert('Aucun retour ne correspond aux filtres sélectionnés.')
      return
    }

    if (!hasEvaluationFilters(exportFilters)) {
      const ok = confirm(
        `Aucun filtre actif : l'export inclura tous les retours (${filteredCount}).\n\n` +
          'Conseil : filtrez par période ou client pour des exports ciblés.\n\nContinuer ?'
      )
      if (!ok) return
    }

    setExporting(true)
    try {
      const qs = buildEvaluationFiltersQueryString(exportFilters)
      const url = qs ? `/api/evaluations/export?${qs}` : '/api/evaluations/export'
      const res = await fetch(url)
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        alert(err.error || 'Aucun retour à exporter')
        return
      }
      const blob = await res.blob()
      const blobUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = blobUrl
      const disposition = res.headers.get('Content-Disposition')
      const match = disposition?.match(/filename="(.+)"/)
      link.download = match?.[1] || 'retours-formation.xlsx'
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(blobUrl)
    } catch {
      alert('Erreur lors de l\'export Excel')
    } finally {
      setExporting(false)
    }
  }

  const filteredEvaluations = evaluations.filter((item) =>
    matchesEvaluationFilters(item, exportFilters)
  )

  const moyenne =
    filteredEvaluations.length > 0
      ? filteredEvaluations.reduce((sum, e) => sum + (e.evaluation ?? 0), 0) /
        filteredEvaluations.length
      : 0

  const avecQuestionnaireComplet = filteredEvaluations.filter(
    (e) => e.questionnaire_submitted_at
  ).length

  const filtersActive = hasEvaluationFilters(exportFilters)

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center text-text-secondary">Chargement...</div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <Link href="/dashboard">
          <Button variant="outline">
            <ArrowLeft size={18} className="mr-2 text-ringenwald-red" />
            Retour
          </Button>
        </Link>
        <h1 className="text-3xl font-bold text-white text-center">Retours formation</h1>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {process.env.NODE_ENV === 'development' && (
            <a href="/api/evaluations/export/preview" download>
              <Button variant="outline" type="button">
                <FileSpreadsheet size={18} className="mr-2 text-text-secondary" />
                Aperçu Excel
              </Button>
            </a>
          )}
          <Button variant="outline" onClick={handleExportExcel} disabled={exporting}>
            <FileSpreadsheet size={18} className="mr-2 text-accent" />
            {exporting ? 'Export…' : `Exporter (${filteredCount})`}
          </Button>
        </div>
      </div>

      <p className="text-sm text-text-secondary mb-8 text-center max-w-2xl mx-auto">
        Les questionnaires sont consultables via export Excel. Utilisez les filtres ci-dessous pour
        cibler une période, un client ou une formation.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg shadow-accent/5">
          <p className="text-sm text-text-secondary mb-2">Retours (filtre actif)</p>
          <p className="text-3xl font-bold text-accent">{filteredCount}</p>
          {filtersActive && (
            <p className="text-xs text-text-secondary mt-1">sur {evaluations.length} au total</p>
          )}
        </div>
        <div className="bg-card border border-ringenwald-red/20 rounded-lg p-6 shadow-lg shadow-ringenwald-red/5">
          <p className="text-sm text-text-secondary mb-2">Moyenne</p>
          <p className="text-3xl font-bold text-ringenwald-red">
            {filteredCount > 0 ? `${moyenne.toFixed(1)}/5` : '—'}
          </p>
        </div>
        <div className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg shadow-accent/5">
          <p className="text-sm text-text-secondary mb-2">Questionnaires complets</p>
          <p className="text-3xl font-bold text-accent">{avecQuestionnaireComplet}</p>
        </div>
      </div>

      <div className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg shadow-accent/5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-text-primary font-medium">
            <Filter size={18} className="text-accent" />
            Filtres d&apos;export
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="text-xs" onClick={applyCurrentYear}>
              Année {new Date().getFullYear()}
            </Button>
            {exportFilters.sessionId && (
              <Button
                type="button"
                variant="outline"
                className="text-xs"
                onClick={() => updateExportFilter({ sessionId: undefined })}
              >
                <X size={14} className="mr-1" />
                Retirer filtre session
              </Button>
            )}
            {filtersActive && (
              <Button type="button" variant="outline" className="text-xs" onClick={resetExportFilters}>
                <X size={14} className="mr-1" />
                Effacer filtres
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-text-secondary mb-1">Session du</label>
            <input
              type="date"
              value={exportFilters.sessionDateFrom ?? ''}
              onChange={(e) => updateExportFilter({ sessionDateFrom: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div>
            <label className="block text-xs text-text-secondary mb-1">Session au</label>
            <input
              type="date"
              value={exportFilters.sessionDateTo ?? ''}
              onChange={(e) => updateExportFilter({ sessionDateTo: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div>
            <label className="block text-xs text-text-secondary mb-1">Client</label>
            <input
              type="text"
              list="evaluation-clients"
              placeholder="Tous les clients"
              value={exportFilters.client ?? ''}
              onChange={(e) => updateExportFilter({ client: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <datalist id="evaluation-clients">
              {clientOptions.map((client) => (
                <option key={client} value={client} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-xs text-text-secondary mb-1">Formation</label>
            <select
              value={exportFilters.moduleId ?? ''}
              onChange={(e) => updateExportFilter({ moduleId: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <option value="">Toutes les formations</option>
              {modules.map((module) => (
                <option key={module.id} value={module.id}>
                  {module.code} — {module.titre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-text-secondary mb-1">Réponse reçue du</label>
            <input
              type="date"
              value={exportFilters.submittedFrom ?? ''}
              onChange={(e) => updateExportFilter({ submittedFrom: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div>
            <label className="block text-xs text-text-secondary mb-1">Réponse reçue au</label>
            <input
              type="date"
              value={exportFilters.submittedTo ?? ''}
              onChange={(e) => updateExportFilter({ submittedTo: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
        </div>

        {filteredCount === 0 && (
          <p className="text-sm text-text-secondary text-center pt-2 border-t border-border">
            Aucun retour ne correspond aux filtres. Ajustez les critères ou exportez depuis une fiche
            session.
          </p>
        )}
      </div>
    </div>
  )
}

export default function EvaluationsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-center text-text-secondary">
          Chargement...
        </div>
      }
    >
      <EvaluationsPageContent />
    </Suspense>
  )
}
