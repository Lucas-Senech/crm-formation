'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  Download,
  FileText,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
} from 'lucide-react'
import Button from '@/components/Button'
import Spinner from '@/components/Spinner'
import { useToast } from '@/contexts/ToastContext'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { isLikelyPdfBuffer } from '@/lib/pdfMagic'

interface InscriptionRow {
  id: string
  presence_confirmee: boolean
  attestation_delivree: boolean
  attestation_url?: string | null
  stagiaires?: { nom: string; prenom: string; entreprise?: string }
}

interface SessionData {
  id: string
  date: string
  client: string
  adresse: string
  statut: string
  modules?: { titre: string; code: string }
  inscriptions?: InscriptionRow[]
}

export default function DossierAttestationsPage() {
  const params = useParams()
  const { showToast } = useToast()
  const sessionId = Array.isArray(params.id) ? params.id[0] : (params.id as string)
  const [session, setSession] = useState<SessionData | null>(null)
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState(false)

  const downloadBundle = async () => {
    if (!sessionId) return
    setDownloading(true)
    try {
      const res = await fetch(`/api/sessions/${sessionId}/dossier-attestations`, {
        credentials: 'include',
        cache: 'no-store',
      })
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string }
        showToast(j.error || `Erreur ${res.status}`, 'error')
        return
      }
      const cd = res.headers.get('Content-Disposition')
      const buf = await res.arrayBuffer()
      if (!isLikelyPdfBuffer(buf)) {
        try {
          const j = JSON.parse(
            new TextDecoder().decode(buf.slice(0, 4000))
          ) as { error?: string }
          showToast(j.error || 'Le serveur n’a pas renvoyé un PDF.', 'error')
        } catch {
          showToast('Réponse invalide : ce n’est pas un fichier PDF.', 'error')
        }
        return
      }
      const blob = new Blob([buf], { type: 'application/pdf' })
      let filename = 'dossier-attestations.pdf'
      if (cd) {
        const m = cd.match(/filename="([^"]+)"/)
        if (m?.[1]) filename = m[1]
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      showToast('Dossier PDF téléchargé.', 'success')
    } catch {
      showToast('Impossible de télécharger le dossier.', 'error')
    } finally {
      setDownloading(false)
    }
  }

  useEffect(() => {
    if (!sessionId) return
    ;(async () => {
      setLoading(true)
      try {
        const res = await fetch(`/api/sessions/${sessionId}`, { cache: 'no-store' })
        const data = await res.json()
        if (data.session) setSession(data.session)
        else setSession(null)
      } catch {
        setSession(null)
      } finally {
        setLoading(false)
      }
    })()
  }, [sessionId])

  if (loading || !sessionId) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col items-center justify-center py-16 gap-3 text-text-secondary">
          <Spinner size="lg" />
          <span>Chargement…</span>
        </div>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <p className="text-ringenwald-red">Session introuvable.</p>
        <Link href="/sessions" className="mt-4 inline-block text-accent underline">
          Retour aux sessions
        </Link>
      </div>
    )
  }

  const inscriptions = session.inscriptions || []
  const withAttestation = inscriptions.filter((i) => i.attestation_delivree && i.attestation_url)
  const presentsSansAttestation = inscriptions.filter(
    (i) => i.presence_confirmee && !i.attestation_delivree
  )
  const canDownloadBundle = withAttestation.length > 0

  const formationLabel = session.modules
    ? `${session.modules.titre} (${session.modules.code})`
    : '—'

  const dateLabel = (() => {
    const d = new Date(session.date)
    const datePart = format(d, 'dd MMMM yyyy', { locale: fr })
    const heurePart = format(d, 'HH:mm', { locale: fr })
    return heurePart !== '00:00' ? `${datePart} à ${heurePart}` : datePart
  })()

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <Link href={`/sessions/${sessionId}`}>
          <Button variant="outline">
            <ArrowLeft size={18} className="mr-2 text-ringenwald-red" />
            Retour à la session
          </Button>
        </Link>
        <Button
          variant="outline"
          disabled={!canDownloadBundle || downloading}
          onClick={downloadBundle}
        >
          <Download size={18} className="mr-2 text-accent" />
          {downloading ? 'Téléchargement…' : 'Télécharger le dossier PDF complet'}
        </Button>
      </div>

      <div className="bg-card border border-accent/25 rounded-lg p-6 mb-6 shadow-lg shadow-accent/5">
        <div className="flex items-start gap-3 mb-2">
          <FileText className="text-accent shrink-0 mt-0.5" size={28} />
          <div>
            <h1 className="text-2xl font-bold text-white">Dossier attestations</h1>
            <p className="text-sm text-text-secondary mt-1">
              Récapitulatif et export unique : page de garde + toutes les attestations générées.
            </p>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-text-secondary mb-1">Client</dt>
            <dd className="text-text-primary font-medium">{session.client || '—'}</dd>
          </div>
          <div>
            <dt className="text-text-secondary mb-1">Formation</dt>
            <dd className="text-text-primary font-medium">{formationLabel}</dd>
          </div>
          <div>
            <dt className="text-text-secondary mb-1">Date</dt>
            <dd className="text-text-primary">{dateLabel}</dd>
          </div>
          <div>
            <dt className="text-text-secondary mb-1">Lieu</dt>
            <dd className="text-text-primary">{session.adresse || '—'}</dd>
          </div>
        </dl>

        {!canDownloadBundle && (
          <p className="mt-4 text-sm text-ringenwald-red flex items-center gap-2">
            <AlertCircle size={18} />
            Générez au moins une attestation depuis la page de la session pour activer le téléchargement du dossier.
          </p>
        )}

        {presentsSansAttestation.length > 0 && (
          <p className="mt-4 text-sm text-amber-200/90 flex items-center gap-2">
            <AlertCircle size={18} />
            {presentsSansAttestation.length} participant(s) marqué(s) présent(s) sans attestation générée — le dossier ne les inclura pas tant qu’elles ne sont pas créées.
          </p>
        )}
      </div>

      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-border bg-background/50">
          <h2 className="text-lg font-semibold text-accent">
            Participants ({inscriptions.length})
          </h2>
        </div>
        <ul className="divide-y divide-border">
          {inscriptions.map((row) => {
            const nom = row.stagiaires
              ? `${(row.stagiaires.nom || '').toUpperCase()} ${row.stagiaires.prenom || ''}`.trim()
              : '—'
            const ok = Boolean(row.attestation_delivree && row.attestation_url)
            return (
              <li
                key={row.id}
                className="px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div>
                  <p className="font-medium text-text-primary">{nom}</p>
                  {row.stagiaires?.entreprise && (
                    <p className="text-xs text-text-secondary">{row.stagiaires.entreprise}</p>
                  )}
                  <p className="text-xs text-text-secondary mt-1">
                    Présent : {row.presence_confirmee ? 'oui' : 'non'}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {ok ? (
                    <>
                      <span className="text-xs flex items-center gap-1 text-accent">
                        <CheckCircle2 size={16} />
                        Attestation enregistrée
                      </span>
                      {row.attestation_url && (
                        <a
                          href={row.attestation_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-accent hover:underline inline-flex items-center gap-1"
                        >
                          Ouvrir le PDF
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </>
                  ) : (
                    <span className="text-xs text-text-secondary">Pas d’attestation</span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
