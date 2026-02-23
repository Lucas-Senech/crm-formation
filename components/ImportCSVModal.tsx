'use client'

import { useState, useRef } from 'react'
import { Upload } from 'lucide-react'
import * as XLSX from 'xlsx'
import Modal from './Modal'
import Button from './Button'
import { useToast } from '@/contexts/ToastContext'
import { parseCSVString, normalizeStagiaireRow } from '@/lib/csvStagiaires'

interface ImportCSVModalProps {
  isOpen: boolean
  onClose: () => void
  onImport: (data: any[]) => Promise<void>
}

const isCSV = (file: File) =>
  file.name.toLowerCase().endsWith('.csv') || file.type === 'text/csv' || file.type === 'application/csv'

export default function ImportCSVModal({ isOpen, onClose, onImport }: ImportCSVModalProps) {
  const { showToast } = useToast()
  const [file, setFile] = useState<File | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
    }
  }

  const parseFile = (result: ArrayBuffer | string, isCsv: boolean): any[] => {
    if (isCsv && typeof result === 'string') {
      return parseCSVString(result)
    }
    const workbook = XLSX.read(new Uint8Array(result as ArrayBuffer), { type: 'array' })
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
    if (!firstSheet) return []
    return XLSX.utils.sheet_to_json(firstSheet, { defval: null, raw: false })
  }

  const handleImport = async () => {
    if (!file) return

    setIsProcessing(true)
    const useCsv = isCSV(file)
    const reader = new FileReader()

    reader.onload = async (e) => {
      try {
        let result = e.target?.result
        if (result == null) {
          showToast('Impossible de lire le fichier.', 'error')
          return
        }
        // Si CSV : essayer ISO-8859-1 si UTF-8 donne 0 lignes valides (Excel français)
        let jsonData = parseFile(result, useCsv)
        if (useCsv && (!jsonData?.length || jsonData.every((r: any) => !r?.nom && !r?.prenom))) {
          try {
            const text = await new Promise<string>((resolve, reject) => {
              const r = new FileReader()
              r.onload = () => resolve(String(r.result ?? ''))
              r.onerror = () => reject(r.error)
              r.readAsText(file, 'ISO-8859-1')
            })
            const retry = parseCSVString(text)
            if (retry?.length && retry.some((r: any) => r?.nom || r?.prenom)) jsonData = retry
          } catch (_) {}
        }
        if (!jsonData.length) {
          showToast('Aucune ligne de donnée trouvée dans le fichier. Vérifiez le format (CSV ou Excel).', 'error')
          return
        }
        // Ignorer les lignes complètement vides
        const nonEmptyRows = jsonData.filter((row: any) =>
          Object.keys(row).some((k) => row[k] != null && String(row[k]).trim() !== '')
        )
        if (!nonEmptyRows.length) {
          showToast('Aucune donnée valide à importer (lignes vides).', 'error')
          return
        }

        const normalizedData = nonEmptyRows.map((row: any) => normalizeStagiaireRow(row as Record<string, unknown>))
          
        await onImport(normalizedData)
        setFile(null)
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
        onClose()
      } catch (error) {
        console.error('Erreur lors du traitement du fichier:', error)
        showToast('Erreur lors du traitement du fichier. Vérifiez le format (CSV ou Excel).', 'error')
      } finally {
        setIsProcessing(false)
      }
    }
    if (useCsv) {
      reader.readAsText(file, 'UTF-8')
    } else {
      reader.readAsArrayBuffer(file)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Importer des stagiaires (CSV/Excel)"
      footer={
        <div className="flex justify-end space-x-3">
          <Button variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={handleImport} disabled={!file || isProcessing}>
            {isProcessing ? 'Import en cours...' : 'Importer'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-text-secondary text-sm">
          Sélectionnez un fichier CSV ou Excel contenant les données des stagiaires.
          Colonnes attendues : nom, prénom, entreprise, fonction, notes
        </p>
        <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls,text/csv,application/csv"
            onChange={handleFileChange}
            className="hidden"
            id="file-upload"
          />
          <label
            htmlFor="file-upload"
            className="cursor-pointer flex flex-col items-center space-y-2"
          >
            <Upload className="text-text-secondary" size={32} />
            <span className="text-text-secondary">
              {file ? file.name : 'Cliquez pour sélectionner un fichier'}
            </span>
          </label>
        </div>
      </div>
    </Modal>
  )
}
