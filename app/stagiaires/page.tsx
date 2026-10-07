'use client'

import { useEffect, useState } from 'react'
import { Plus, Search, Edit, Trash2, Eye, Upload, ArrowRight, ExternalLink } from 'lucide-react'
import Button from '@/components/Button'
import Modal from '@/components/Modal'
import StagiaireForm from '@/components/StagiaireForm'
import ImportCSVModal from '@/components/ImportCSVModal'
import Link from 'next/link'

interface Stagiaire {
  id: string
  nom: string
  prenom: string
  email: string
  telephone?: string
  entreprise?: string
  fonction: string
}

export default function StagiairesPage() {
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
          alert(`⚠️ ${error.error}\n\nLe stagiaire existe déjà dans la base de données.`)
        } else {
          alert(error.error || 'Erreur lors de l\'enregistrement')
        }
        return
      }

      setIsModalOpen(false)
      setEditingStagiaire(null)
      loadStagiaires()
    } catch (error) {
      console.error('Erreur:', error)
      alert('Erreur lors de l\'enregistrement')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce stagiaire ?')) return

    try {
      const res = await fetch(`/api/stagiaires/${id}`, { method: 'DELETE' })
      if (res.ok) {
        loadStagiaires()
      } else {
        alert('Erreur lors de la suppression')
      }
    } catch (error) {
      console.error('Erreur:', error)
      alert('Erreur lors de la suppression')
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
        if (result.details) {
          if (Array.isArray(result.details)) {
            errorMessage += '\n\nDétails:\n' + result.details.slice(0, 10).join('\n')
            if (result.details.length > 10) {
              errorMessage += `\n... et ${result.details.length - 10} autre(s) erreur(s)`
            }
          } else {
            errorMessage += '\n\n' + result.details
          }
        }
        alert(errorMessage)
        return
      }

      // Afficher un message de succès avec les warnings si présents
      if (result.warnings && result.warnings.length > 0) {
        let message = result.message || `${result.count} stagiaire(s) importé(s) avec succès.`
        message += '\n\nAvertissements:\n' + result.warnings.slice(0, 10).join('\n')
        if (result.warnings.length > 10) {
          message += `\n... et ${result.warnings.length - 10} autre(s) avertissement(s)`
        }
        alert(message)
      } else {
        alert(`${result.count} stagiaire(s) importé(s) avec succès !`)
      }

      loadStagiaires()
    } catch (error: any) {
      console.error('Erreur:', error)
      alert(`Erreur lors de l'import: ${error.message || 'Erreur inconnue'}`)
    }
  }

  const entreprises = Array.from(new Set(stagiaires.map(s => s.entreprise).filter(Boolean)))

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold text-text-primary">Stagiaires</h1>
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            title="Ouvrir le formulaire d'inscription en ligne à envoyer aux entreprises"
            onClick={() =>
              window.open('https://participants-formation.vercel.app/', '_blank', 'noopener,noreferrer')
            }
          >
            <ExternalLink size={18} className="mr-2 text-accent" />
            Inscriptions salariés
          </Button>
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
            placeholder="Rechercher (nom, email, entreprise)..."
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
        <div className="text-center text-text-secondary py-12">Chargement...</div>
      ) : stagiaires.length === 0 ? (
        <div className="text-center text-text-secondary py-12">Aucun stagiaire trouvé</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {stagiaires.map((stagiaire) => (
              <article
                key={stagiaire.id}
                className="group bg-card border border-border/80 rounded-xl overflow-hidden hover:border-accent/35 hover:shadow-lg hover:shadow-card-hover transition-all"
              >
                <Link href={`/stagiaires/${stagiaire.id}`} className="block p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg font-semibold text-text-primary group-hover:text-accent transition-colors truncate">
                        {stagiaire.prenom} {stagiaire.nom}
                      </h3>
                      {stagiaire.entreprise && (
                        <p className="mt-1.5 text-sm text-accent/90 truncate">
                          {stagiaire.entreprise}
                        </p>
                      )}
                    </div>
                    <ArrowRight
                      size={18}
                      className="text-text-secondary opacity-0 group-hover:opacity-100 group-hover:text-accent transition-all shrink-0 mt-1"
                    />
                  </div>
                </Link>

                <div
                  className="flex items-center gap-2 px-4 py-3 border-t border-border bg-background/50"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Link href={`/stagiaires/${stagiaire.id}`} className="flex-1">
                    <Button variant="outline" className="w-full text-sm">
                      <Eye size={16} className="mr-1.5 text-ringenwald-red" />
                      Voir détails
                    </Button>
                  </Link>
                  <Button
                    variant="outline"
                    aria-label="Modifier"
                    onClick={() => {
                      setEditingStagiaire(stagiaire)
                      setIsModalOpen(true)
                    }}
                  >
                    <Edit size={16} />
                  </Button>
                  <Button
                    variant="danger"
                    aria-label="Supprimer"
                    onClick={() => handleDelete(stagiaire.id)}
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              </article>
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
