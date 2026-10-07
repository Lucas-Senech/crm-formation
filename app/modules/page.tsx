'use client'

import { useEffect, useState } from 'react'
import { Plus, Search, Edit, Trash2, Eye } from 'lucide-react'
import Button from '@/components/Button'
import Modal from '@/components/Modal'
import ModuleForm from '@/components/ModuleForm'
import Link from 'next/link'
import { formatModuleDureeShort } from '@/lib/moduleUtils'

interface Module {
  id: string
  code: string
  titre: string
  duree: number
  duree_unite?: 'heures' | 'minutes'
  prix?: number
  actif: boolean
}

export default function ModulesPage() {
  const [modules, setModules] = useState<Module[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [actifFilter, setActifFilter] = useState<string>('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingModule, setEditingModule] = useState<Module | null>(null)

  const loadModules = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (search) params.append('search', search)
      if (actifFilter !== '') params.append('actif', actifFilter)

      const res = await fetch(`/api/modules?${params}`)
      const data = await res.json()
      setModules(data.modules || [])
    } catch (error) {
      console.error('Erreur chargement modules:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadModules()
  }, [search, actifFilter])

  const handleSubmit = async (formData: any) => {
    try {
      const url = editingModule
        ? `/api/modules/${editingModule.id}`
        : '/api/modules'
      const method = editingModule ? 'PUT' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      if (!res.ok) {
        const error = await res.json()
        alert(error.error || 'Erreur lors de l\'enregistrement')
        return
      }

      setIsModalOpen(false)
      setEditingModule(null)
      loadModules()
    } catch (error) {
      console.error('Erreur:', error)
      alert('Erreur lors de l\'enregistrement')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce module ?')) return

    try {
      const res = await fetch(`/api/modules/${id}`, { method: 'DELETE' })
      if (res.ok) {
        loadModules()
      } else {
        alert('Erreur lors de la suppression')
      }
    } catch (error) {
      console.error('Erreur:', error)
      alert('Erreur lors de la suppression')
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-text-primary">Modules</h1>
        <Button onClick={() => {
          setEditingModule(null)
          setIsModalOpen(true)
        }}>
          <Plus size={18} className="mr-2" />
          Nouveau module
        </Button>
      </div>

      {/* Filtres */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-text-secondary" size={20} />
          <input
            type="text"
            placeholder="Rechercher (code, titre, description)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <select
          value={actifFilter}
          onChange={(e) => setActifFilter(e.target.value)}
          className="px-4 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
        >
          <option value="">Tous les statuts</option>
          <option value="true">Actifs</option>
          <option value="false">Inactifs</option>
        </select>
      </div>

      {/* Liste */}
      {loading ? (
        <div className="text-center text-text-secondary py-12">Chargement...</div>
      ) : modules.length === 0 ? (
        <div className="text-center text-text-secondary py-12">Aucun module trouvé</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {modules.map(module => (
            <div key={module.id} className={`bg-card border ${modules.indexOf(module) % 2 === 0 ? 'border-accent/20 hover:border-accent/40 hover:shadow-accent/5' : 'border-ringenwald-red/20 hover:border-ringenwald-red/40 hover:shadow-ringenwald-red/5'} rounded-lg p-6 hover:shadow-lg transition-all`}>
              <div className="flex items-start justify-between mb-2">
                <h3 className="text-lg font-semibold text-text-primary">
                  {module.code}
                </h3>
                <span className={`px-2 py-1 text-xs rounded ${
                  module.actif 
                    ? 'bg-accent/20 text-accent border border-accent/30' 
                    : 'bg-ringenwald-red/20 text-ringenwald-red border border-ringenwald-red/30'
                }`}>
                  {module.actif ? 'Actif' : 'Inactif'}
                </span>
              </div>
              <p className="text-text-primary mb-2">{module.titre}</p>
              <div className="flex items-center justify-between text-sm text-text-secondary mb-4">
                <span>
                  Durée: {formatModuleDureeShort(module.duree, module.duree_unite)}
                </span>
                {module.prix && <span>Prix: {module.prix}€</span>}
              </div>
              <div className="flex space-x-2">
                <Link href={`/modules/${module.id}`}>
                  <Button variant="outline" className="flex-1">
                    <Eye size={16} className="mr-1 text-ringenwald-red" />
                    Voir
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditingModule(module)
                    setIsModalOpen(true)
                  }}
                >
                  <Edit size={16} />
                </Button>
                <Button
                  variant="danger"
                  onClick={() => handleDelete(module.id)}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setEditingModule(null)
        }}
        title={editingModule ? 'Modifier le module' : 'Nouveau module'}
      >
        <ModuleForm
          initialData={editingModule || undefined}
          onSubmit={handleSubmit}
          onCancel={() => {
            setIsModalOpen(false)
            setEditingModule(null)
          }}
        />
      </Modal>
    </div>
  )
}
