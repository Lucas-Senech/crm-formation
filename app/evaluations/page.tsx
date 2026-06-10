'use client'

import { useEffect, useState } from 'react'
import { Star, ArrowLeft, Search } from 'lucide-react'
import Button from '@/components/Button'
import Link from 'next/link'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'

interface Evaluation {
  id: string
  evaluation: number
  commentaire?: string
  updated_at: string
  stagiaires?: {
    id: string
    nom: string
    prenom: string
    email: string
    entreprise?: string
  }
  sessions?: {
    id: string
    date: string
    client: string
    adresse: string
    modules?: {
      code: string
      titre: string
    }
  }
}

export default function EvaluationsPage() {
  const [evaluations, setEvaluations] = useState<Evaluation[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterNote, setFilterNote] = useState<string>('')

  useEffect(() => {
    loadEvaluations()
  }, [])

  const loadEvaluations = async () => {
    try {
      const res = await fetch('/api/evaluations')
      const data = await res.json()
      setEvaluations(data.evaluations || [])
    } catch (error) {
      console.error('Erreur chargement évaluations:', error)
    } finally {
      setLoading(false)
    }
  }

  const filteredEvaluations = evaluations.filter(evalItem => {
    const matchesSearch = !search || 
      `${evalItem.stagiaires?.prenom} ${evalItem.stagiaires?.nom}`.toLowerCase().includes(search.toLowerCase()) ||
      evalItem.stagiaires?.email?.toLowerCase().includes(search.toLowerCase()) ||
      evalItem.sessions?.modules?.titre?.toLowerCase().includes(search.toLowerCase()) ||
      evalItem.sessions?.modules?.code?.toLowerCase().includes(search.toLowerCase())
    
    const matchesNote = !filterNote || evalItem.evaluation.toString() === filterNote

    return matchesSearch && matchesNote
  })

  const moyenne = filteredEvaluations.length > 0
    ? filteredEvaluations.reduce((sum, e) => sum + e.evaluation, 0) / filteredEvaluations.length
    : 0

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center text-text-secondary">Chargement...</div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <Link href="/dashboard">
          <Button variant="outline">
            <ArrowLeft size={18} className="mr-2 text-ringenwald-red" />
            Retour
          </Button>
        </Link>
        <h1 className="text-3xl font-bold text-white">
          Toutes les évaluations
        </h1>
        <div className="w-24"></div>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg shadow-accent/5">
          <p className="text-sm text-text-secondary mb-2">Total évaluations</p>
          <p className="text-3xl font-bold text-accent">{filteredEvaluations.length}</p>
        </div>
        <div className="bg-card border border-ringenwald-red/20 rounded-lg p-6 shadow-lg shadow-ringenwald-red/5">
          <p className="text-sm text-text-secondary mb-2">Moyenne générale</p>
          <p className="text-3xl font-bold text-ringenwald-red">
            {moyenne.toFixed(1)}/10
          </p>
        </div>
        <div className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg shadow-accent/5">
          <p className="text-sm text-text-secondary mb-2">Taux de satisfaction</p>
          <p className="text-3xl font-bold text-accent">
            {filteredEvaluations.length > 0
              ? ((filteredEvaluations.filter(e => e.evaluation >= 7).length / filteredEvaluations.length) * 100).toFixed(0)
              : 0}%
          </p>
        </div>
      </div>

      {/* Filtres */}
      <div className="bg-card border border-accent/20 rounded-lg p-6 mb-6 shadow-lg shadow-accent/5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-text-secondary" size={20} />
            <input
              type="text"
              placeholder="Rechercher par stagiaire, email, formation..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div>
            <select
              value={filterNote}
              onChange={(e) => setFilterNote(e.target.value)}
              className="w-full px-4 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <option value="">Toutes les notes</option>
              <option value="10">10/10</option>
              <option value="9">9/10</option>
              <option value="8">8/10</option>
              <option value="7">7/10</option>
              <option value="6">6/10</option>
              <option value="5">5/10</option>
              <option value="4">4/10</option>
              <option value="3">3/10</option>
              <option value="2">2/10</option>
              <option value="1">1/10</option>
            </select>
          </div>
        </div>
      </div>

      {/* Liste des évaluations */}
      <div className="space-y-4">
        {filteredEvaluations.length === 0 ? (
          <div className="bg-card border border-accent/20 rounded-lg p-8 text-center">
            <p className="text-text-secondary">Aucune évaluation trouvée</p>
          </div>
        ) : (
          filteredEvaluations.map((evalItem) => (
            <div
              key={evalItem.id}
              className="bg-card border border-accent/20 rounded-lg p-6 shadow-lg shadow-accent/5 hover:border-ringenwald-red/50 transition-colors"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-4 mb-4">
                    <div className={`flex items-center justify-center w-16 h-16 rounded-full font-bold text-xl ${
                      evalItem.evaluation >= 8 
                        ? 'bg-gradient-to-r from-accent to-ringenwald-red text-white'
                        : evalItem.evaluation >= 6
                        ? 'bg-ringenwald-red/20 text-ringenwald-red border-2 border-ringenwald-red'
                        : 'bg-ringenwald-red/10 text-ringenwald-red border-2 border-ringenwald-red/50'
                    }`}>
                      {evalItem.evaluation}/10
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-1">
                        <p className="font-semibold text-lg text-text-primary">
                          {evalItem.stagiaires?.prenom} {evalItem.stagiaires?.nom}
                        </p>
                        {evalItem.stagiaires?.entreprise && (
                          <span className="text-xs text-text-secondary bg-accent/10 px-2 py-1 rounded">
                            {evalItem.stagiaires.entreprise}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-text-secondary">{evalItem.stagiaires?.email}</p>
                      <p className="text-sm font-medium text-accent mt-1">
                        {evalItem.sessions?.modules?.code} - {evalItem.sessions?.modules?.titre}
                      </p>
                      {evalItem.sessions?.date && (
                        <p className="text-xs text-text-secondary mt-1">
                          {format(new Date(evalItem.sessions.date), 'dd MMMM yyyy', { locale: fr })} - {evalItem.sessions.client} ({evalItem.sessions.adresse})
                        </p>
                      )}
                    </div>
                  </div>
                  {evalItem.commentaire && (
                    <div className="mt-4 p-4 bg-background border border-border rounded-lg">
                      <p className="text-sm text-text-secondary italic">
                        "{evalItem.commentaire}"
                      </p>
                    </div>
                  )}
                  <p className="text-xs text-text-secondary mt-3">
                    Évalué le {format(new Date(evalItem.updated_at), 'dd MMMM yyyy à HH:mm', { locale: fr })}
                  </p>
                </div>
                <div className="ml-4">
                  <Link href={`/sessions/${evalItem.sessions?.id}`}>
                    <Button variant="outline" className="text-xs">
                      Voir la session
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
