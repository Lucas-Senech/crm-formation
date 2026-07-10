'use client'

import { useState, useRef } from 'react'
import { Upload } from 'lucide-react'
import Modal from './Modal'
import Button from './Button'
import { parseImportFile } from '@/lib/csvStagiaires'

interface ImportCSVModalProps {
  isOpen: boolean
  onClose: () => void
  onImport: (data: any[]) => Promise<void>
}

export default function ImportCSVModal({ isOpen, onClose, onImport }: ImportCSVModalProps) {
  const [file, setFile] = useState<File | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
    }
  }

  const handleImport = async () => {
    if (!file) return

    setIsProcessing(true)
    try {
      const rows = await parseImportFile(file)
      if (!rows.length) {
        alert('Aucune ligne trouvée dans le fichier.')
        return
      }

      const valid = rows.filter((row) => row.nom && row.prenom)
      if (!valid.length) {
        alert(
          'Aucune ligne avec nom et prénom valides. Vérifiez que votre fichier contient bien les colonnes « Nom » et « Prénom ».'
        )
        return
      }

      await onImport(valid)
      setFile(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
      onClose()
    } catch (error) {
      console.error('Erreur lors du traitement du fichier:', error)
      alert('Erreur lors du traitement du fichier. Vérifiez le format.')
    } finally {
      setIsProcessing(false)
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
          Sélectionnez un fichier CSV (point-virgule ou virgule) ou Excel. Colonnes reconnues : Nom,
          Prénom, Email, Fonction, Raison sociale, Date de naissance… Seuls le nom et le prénom sont
          obligatoires.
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
