'use client'

import { useEffect, useState } from 'react'
import { Plus, Search, Edit, Trash2, Eye, Upload } from 'lucide-react'
import Button from '@/components/Button'
import Modal from '@/components/Modal'
import StagiaireForm from '@/components/StagiaireForm'
import ImportCSVModal from '@/components/ImportCSVModal'
import Link from 'next/link'
import { useToast } from '@/contexts/ToastContext'
import { useConfirm } from '@/contexts/ConfirmContext'
import Spinner from '@/components/Spinner'

interface Stagiaire {
  id: string
  nom: string
  prenom: string
  entreprise?: string
  fonction: string
  notes?: string
}

export default function StagiairesPage() {
  const { showToast } = useToast()
  const { confirm } = useConfirm()
  const [stagiaires, setStagiaires] = useState<Stagiaire[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [entrepriseFilter, setEntrepriseFilter] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)
  const [editingStagiaire, setEditingStagiaire] = useState<Stagiaire | null>(null)

  const loadStagiaires = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (search) params.append('search', search)
      if (entrepriseFilter) params.append('entreprise', entrepriseFilter)

      const res = await fetch(`/api/stagiaires?${params}`)
      const data = await res.json()
      setStagiaires(data.stagiaires || [])
    } catch (error) {
      console.error('Erreur chargement stagiaires:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadStagiaires()
  }, [search, entrepriseFilter])

  const handleSubmit = async (formData: any) => {
    try {
      const url = editingStagiaire
        ? `/api/stagiaires/${editingStagiaire.id}`
        : '/api/stagiaires'
      const method = editingStagiaire ? 'PUT' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      if (!res.ok) {
        const error = await res.json()
        if (error.duplicate) {
          showToast('Ce stagiaire existe déjà dans la base de données.', 'error')
        } else {
          showToast(error.error || 'Erreur lors de l\'enregistrement', 'error')
        }
        return
      }

      setIsModalOpen(false)
      setEditingStagiaire(null)
      loadStagiaires()
      showToast(editingStagiaire ? 'Stagiaire modifié.' : 'Stagiaire créé.', 'success')
    } catch (error) {
      console.error('Erreur:', error)
      showToast('Erreur lors de l\'enregistrement', 'error')
    }
  }

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: 'Supprimer le stagiaire',
      message: 'Êtes-vous sûr de vouloir supprimer ce stagiaire ?',
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return

    try {
      const res = await fetch(`/api/stagiaires/${id}`, { method: 'DELETE' })
      if (res.ok) {
        loadStagiaires()
        showToast('Stagiaire supprimé.', 'success')
      } else {
        showToast('Erreur lors de la suppression', 'error')
      }
    } catch (error) {
      console.error('Erreur:', error)
      showToast('Erreur lors de la suppression', 'error')
    }
  }

  const handleImport = async (data: any[]) => {
    try {
      const res = await fetch('/api/stagiaires/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stagiaires: data }),
      })

      const result = await res.json()

      if (!res.ok) {
        let errorMessage = result.error || 'Erreur lors de l\'import'
        if (result.details && Array.isArray(result.details) && result.details.length > 0) {
          errorMessage += ': ' + result.details.slice(0, 2).join(' ')
        }
        showToast(errorMessage, 'error')
        return
      }

      if (result.count === 0) {
        showToast('Aucun stagiaire importé (doublons ou erreurs).', 'info')
      } else if (result.warnings && result.warnings.length > 0) {
        showToast(`${result.count} stagiaire(s) importé(s) avec ${result.warnings.length} avertissement(s).`, 'info')
      } else {
        showToast(`${result.count} stagiaire(s) importé(s) avec succès.`, 'success')
      }

      await loadStagiaires()
    } catch (error: unknown) {
      console.error('Erreur:', error)
      showToast(`Erreur lors de l'import: ${error instanceof Error ? error.message : 'Erreur inconnue'}`, 'error')
    }
  }

  const entreprises = Array.from(new Set(stagiaires.map(s => s.entreprise).filter(Boolean)))

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold text-white">Stagiaires</h1>
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          <Button
            variant="outline"
            onClick={() => setIsImportModalOpen(true)}
            className="w-full sm:w-auto"
          >
            <Upload size={18} className="mr-2 text-ringenwald-red" />
            Importer CSV
          </Button>
          <Button
            onClick={() => {
              setEditingStagiaire(null)
              setIsModalOpen(true)
            }}
            className="w-full sm:w-auto"
          >
            <Plus size={18} className="mr-2" />
            Nouveau stagiaire
          </Button>
        </div>
      </div>

      {/* Filtres */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-text-secondary" size={20} />
          <input
            type="text"
            placeholder="Rechercher (nom, prénom, entreprise)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <select
          value={entrepriseFilter}
          onChange={(e) => setEntrepriseFilter(e.target.value)}
          className="px-4 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
        >
          <option value="">Toutes les entreprises</option>
          {entreprises.map(entreprise => (
            <option key={entreprise} value={entreprise}>{entreprise}</option>
          ))}
        </select>
      </div>

      {/* Liste */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 gap-3 text-text-secondary">
          <Spinner size="lg" />
          <span>Chargement...</span>
        </div>
      ) : stagiaires.length === 0 ? (
        <div className="text-center text-text-secondary py-12">Aucun stagiaire trouvé</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {stagiaires.map(stagiaire => (
            <div key={stagiaire.id} className={`bg-card border ${stagiaires.indexOf(stagiaire) % 2 === 0 ? 'border-accent/20 hover:border-accent/40 hover:shadow-accent/5' : 'border-ringenwald-red/20 hover:border-ringenwald-red/40 hover:shadow-ringenwald-red/5'} rounded-lg p-6 hover:shadow-lg transition-all cursor-pointer`}>
              <Link href={`/stagiaires/${stagiaire.id}`} className="block">
                <h3 className="text-lg font-semibold text-text-primary mb-2 hover:text-accent transition-colors">
                  {stagiaire.prenom} {stagiaire.nom}
                </h3>
                {stagiaire.entreprise && (
                  <p className="text-sm text-text-secondary mb-1">{stagiaire.entreprise}</p>
                )}
                <p className="text-sm text-text-secondary mb-4">{stagiaire.fonction}</p>
              </Link>
              <div className="flex space-x-2 mt-4" onClick={(e) => e.stopPropagation()}>
                <Link href={`/stagiaires/${stagiaire.id}`} className="flex-1">
                  <Button variant="outline" className="w-full">
                    <Eye size={16} className="mr-1 text-ringenwald-red" />
                    Voir détails
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditingStagiaire(stagiaire)
                    setIsModalOpen(true)
                  }}
                  aria-label="Modifier le stagiaire"
                >
                  <Edit size={16} />
                </Button>
                <Button
                  variant="danger"
                  onClick={() => handleDelete(stagiaire.id)}
                  aria-label="Supprimer le stagiaire"
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setEditingStagiaire(null)
        }}
        title={editingStagiaire ? 'Modifier le stagiaire' : 'Nouveau stagiaire'}
      >
        <StagiaireForm
          initialData={editingStagiaire || undefined}
          onSubmit={handleSubmit}
          onCancel={() => {
            setIsModalOpen(false)
            setEditingStagiaire(null)
          }}
        />
      </Modal>

      <ImportCSVModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={handleImport}
      />
    </div>
  )
}
