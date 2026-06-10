'use client'

import { useState, useRef } from 'react'
import { Upload } from 'lucide-react'
import * as XLSX from 'xlsx'
import Modal from './Modal'
import Button from './Button'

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
      const reader = new FileReader()
      reader.onload = async (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer)
          const workbook = XLSX.read(data, { type: 'array' })
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
          const jsonData = XLSX.utils.sheet_to_json(firstSheet, { 
            defval: null, // Utiliser null pour les cellules vides
            raw: false // Convertir les valeurs en strings
          })
          
          // Normaliser les clés des objets (insensible à la casse, accents, espaces)
          const normalizedData = jsonData.map((row: any) => {
            const normalized: any = {}
            Object.keys(row).forEach(key => {
              if (key) {
                // Normaliser la clé : minuscules, supprimer accents, remplacer espaces par underscores
                const normalizedKey = key
                  .toLowerCase()
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '')
                  .trim()
                  .replace(/\s+/g, '_')
                  .replace(/[^a-z0-9_]/g, '')
                
                // Mapping des variantes courantes
                const mapping: Record<string, string> = {
                  'nom': 'nom',
                  'name': 'nom',
                  'lastname': 'nom',
                  'prenom': 'prenom',
                  'firstname': 'prenom',
                  'email': 'email',
                  'mail': 'email',
                  'courriel': 'email',
                  'telephone': 'telephone',
                  'tel': 'telephone',
                  'phone': 'telephone',
                  'portable': 'telephone',
                  'mobile': 'telephone',
                  'entreprise': 'entreprise',
                  'company': 'entreprise',
                  'societe': 'entreprise',
                  'fonction': 'fonction',
                  'poste': 'fonction',
                  'job': 'fonction',
                  'date_naissance': 'date_naissance',
                  'naissance': 'date_naissance',
                  'birthdate': 'date_naissance',
                  'sexe': 'sexe',
                  'gender': 'sexe',
                  'niveau_etude': 'niveau_etude',
                  'niveau': 'niveau_etude',
                  'education': 'niveau_etude',
                  'notes': 'notes',
                  'note': 'notes',
                  'commentaire': 'notes',
                  'comment': 'notes',
                }
                
                normalized[mapping[normalizedKey] || normalizedKey] = row[key]
              }
            })
            return normalized
          })
          
          await onImport(normalizedData)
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
      reader.readAsArrayBuffer(file)
    } catch (error) {
      console.error('Erreur lors de l\'import:', error)
      alert('Erreur lors de l\'import du fichier.')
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
          Sélectionnez un fichier CSV ou Excel contenant les données des stagiaires.
          Les colonnes attendues : nom, prenom, email, telephone, entreprise, fonction
        </p>
        <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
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
