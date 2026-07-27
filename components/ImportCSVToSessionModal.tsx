'use client'

import { useState, useRef } from 'react'
import { Upload } from 'lucide-react'
import Modal from './Modal'
import Button from './Button'
import { useToast } from '@/contexts/ToastContext'
import { parseCSVString, normalizeStagiaireRow } from '@/lib/csvStagiaires'

interface ImportCSVToSessionModalProps {
  isOpen: boolean
  onClose: () => void
  sessionId: string
  placesMax?: number
  placesRestantes?: number
  onSuccess: () => void
}

export default function ImportCSVToSessionModal({
  isOpen,
  onClose,
  sessionId,
  placesMax = 20,
  placesRestantes,
  onSuccess,
}: ImportCSVToSessionModalProps) {
  const { showToast } = useToast()
  const [file, setFile] = useState<File | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const isCSV = (f: File) =>
    f.name.toLowerCase().endsWith('.csv') || f.type === 'text/csv' || f.type === 'application/csv'

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0]
    if (selected) setFile(selected)
  }

  const handleImport = async () => {
    if (!file) {
      showToast('Veuillez sélectionner un fichier CSV.', 'error')
      return
    }
    if (!sessionId) {
      showToast('Session introuvable. Rechargez la page.', 'error')
      return
    }
    setIsProcessing(true)
    const reader = new FileReader()
    reader.onload = async (e) => {
      try {
        let result = e.target?.result
        if (result == null) {
          showToast('Impossible de lire le fichier.', 'error')
          return
        }
        let rows: Record<string, string>[]
        if (isCSV(file)) {
          let text = typeof result === 'string' ? result : new TextDecoder('utf-8').decode(result as ArrayBuffer)
          rows = parseCSVString(text)
          const stagiairesFromRows = rows.map((r) => normalizeStagiaireRow(r as Record<string, unknown>))
          const validFromRows = stagiairesFromRows.filter((s) => s.nom && s.prenom)
          // Si aucune ligne valide avec UTF-8, réessayer en ISO-8859-1 (Excel français)
          if (!validFromRows.length && rows.length > 0) {
            try {
              text = await new Promise<string>((resolve, reject) => {
                const r = new FileReader()
                r.onload = () => resolve(String(r.result ?? ''))
                r.onerror = () => reject(r.error)
                r.readAsText(file, 'ISO-8859-1')
              })
              rows = parseCSVString(text)
            } catch (_) {}
          }
        } else {
          showToast('Veuillez sélectionner un fichier CSV.', 'error')
          return
        }
        if (!rows.length) {
          showToast('Aucune ligne trouvée dans le fichier.', 'error')
          return
        }
        const nonEmpty = rows.filter((row) =>
          Object.keys(row).some((k) => row[k] != null && String(row[k]).trim() !== '')
        )
        if (!nonEmpty.length) {
          showToast('Aucune donnée valide (lignes vides).', 'error')
          return
        }
        const stagiaires = nonEmpty.map((row) =>
          normalizeStagiaireRow(row as unknown as Record<string, unknown>)
        )
        const valid = stagiaires.filter((s) => s.nom && s.prenom)
        if (valid.length === 0) {
          showToast('Aucune ligne avec nom et prénom valides.', 'error')
          return
        }

        // Feedback immédiat pour confirmer la bonne lecture du fichier
        showToast(
          `${valid.length} ligne(s) valide(s) détectée(s). Inscription en cours...`,
          'info'
        )

        const res = await fetch(`/api/sessions/${sessionId}/inscriptions/bulk`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stagiaires: valid }),
        })
        const data = await res.json()

        if (!res.ok) {
          showToast(data.error || 'Erreur lors de l\'import', 'error')
          return
        }

        const count = data.count ?? 0
        const errCount = data.errors?.length ?? 0
        const skipCount = data.warnings?.length ?? 0
        if (count > 0) {
          showToast(
            `${count} stagiaire(s) inscrit(s) à la session.` +
              (errCount > 0 ? ` ${errCount} erreur(s).` : '') +
              (skipCount > 0 ? ` ${skipCount} déjà inscrit(s).` : ''),
            errCount > 0 ? 'info' : 'success'
          )
          onSuccess()
          setFile(null)
          if (fileInputRef.current) fileInputRef.current.value = ''
          onClose()
        } else {
          showToast(
            errCount > 0
              ? data.errors?.slice(0, 2).join(' ') || 'Aucun stagiaire inscrit.'
              : 'Aucun stagiaire inscrit (doublons ou places insuffisantes).',
            'error'
          )
        }
      } catch (err) {
        console.error(err)
        showToast('Erreur lors du traitement du fichier.', 'error')
      } finally {
        setIsProcessing(false)
      }
    }
    reader.readAsText(file, 'UTF-8')
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Inscrire des stagiaires depuis un CSV"
      footer={
        <div className="flex justify-end space-x-3">
          <Button variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={handleImport} disabled={!file || isProcessing}>
            {isProcessing ? 'Import en cours...' : 'Importer et inscrire'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-text-secondary text-sm">
          Choisissez un fichier CSV (nom, prénom, email, fonction…). Les stagiaires seront créés s’ils n’existent pas, puis inscrits à cette session.
          {placesRestantes != null && (
            <>
              {' '}
              <span className={placesRestantes <= 0 ? 'text-ringenwald-red' : 'text-accent'}>
                {placesRestantes <= 0
                  ? `Limite atteinte (${placesMax} stagiaires maximum).`
                  : `${placesRestantes} place${placesRestantes !== 1 ? 's' : ''} restante${placesRestantes !== 1 ? 's' : ''} sur ${placesMax}.`}
              </span>
            </>
          )}
        </p>
        <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv,application/csv"
            onChange={handleFileChange}
            className="hidden"
            id="session-csv-upload"
          />
          <label
            htmlFor="session-csv-upload"
            className="cursor-pointer flex flex-col items-center space-y-2"
          >
            <Upload className="text-text-secondary" size={32} />
            <span className="text-text-secondary">
              {file ? file.name : 'Cliquez pour sélectionner un fichier CSV'}
            </span>
          </label>
        </div>
      </div>
    </Modal>
  )
}
