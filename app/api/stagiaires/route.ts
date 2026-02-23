import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

// Fonction pour normaliser les noms d'entreprises (regrouper les variantes)
function normalizeEntreprise(entreprise: string | null | undefined): string | null {
  if (!entreprise || typeof entreprise !== 'string') return null
  
  // Nettoyer et normaliser
  let normalized = entreprise
    .trim()
    .replace(/\s+/g, ' ') // Remplacer les espaces multiples par un seul
    .toLowerCase() // Mettre en minuscules d'abord
  
  // Mettre la première lettre de chaque mot en majuscule
  normalized = normalized
    .split(' ')
    .map(word => {
      if (word.length === 0) return word
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    })
    .join(' ')
  
  return normalized || null
}

// Fonction pour normaliser les noms et prénoms (pour la comparaison)
function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ')
}

// Fonction pour calculer la distance de Levenshtein (nombre de modifications nécessaires)
function levenshteinDistance(str1: string, str2: string): number {
  const len1 = str1.length
  const len2 = str2.length
  
  if (len1 === 0) return len2
  if (len2 === 0) return len1
  
  const matrix: number[][] = []
  
  for (let i = 0; i <= len1; i++) {
    matrix[i] = [i]
  }
  
  for (let j = 0; j <= len2; j++) {
    matrix[0][j] = j
  }
  
  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      const cost = str1[i - 1] === str2[j - 1] ? 0 : 1
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,      // Suppression
        matrix[i][j - 1] + 1,      // Insertion
        matrix[i - 1][j - 1] + cost // Substitution
      )
    }
  }
  
  return matrix[len1][len2]
}

// Fonction pour calculer la similarité entre deux chaînes (0 à 1, où 1 = identique)
function similarity(str1: string, str2: string): number {
  const normalized1 = normalizeName(str1)
  const normalized2 = normalizeName(str2)
  
  if (normalized1 === normalized2) return 1
  
  const maxLen = Math.max(normalized1.length, normalized2.length)
  if (maxLen === 0) return 1
  
  const distance = levenshteinDistance(normalized1, normalized2)
  return 1 - (distance / maxLen)
}

// Seuil de similarité pour considérer deux noms comme similaires (0.85 = 85% de similarité)
const SIMILARITY_THRESHOLD = 0.85

// Vérifier si un stagiaire existe déjà (nom + prénom similaires)
async function findDuplicateStagiaire(nom: string, prenom: string) {
  try {
    const { data: allCandidates, error } = await supabaseAdmin
      .from('stagiaires')
      .select('*')

    if (error || !allCandidates?.length) return null

    const potentialDuplicates = allCandidates.filter(candidate => {
      const nomSimilarity = similarity(nom, candidate.nom)
      const prenomSimilarity = similarity(prenom, candidate.prenom)
      return nomSimilarity >= SIMILARITY_THRESHOLD && prenomSimilarity >= SIMILARITY_THRESHOLD
    })

    if (potentialDuplicates.length > 0) {
      potentialDuplicates.sort((a, b) => {
        const simA = similarity(nom, a.nom) + similarity(prenom, a.prenom)
        const simB = similarity(nom, b.nom) + similarity(prenom, b.prenom)
        return simB - simA
      })
      return potentialDuplicates[0]
    }
    return null
  } catch (error) {
    console.error('Erreur recherche doublon:', error)
    return null
  }
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const search = searchParams.get('search')
    const entreprise = searchParams.get('entreprise')

    let query = supabaseAdmin.from('stagiaires').select('*')

    if (search) {
      query = query.or(`nom.ilike.%${search}%,prenom.ilike.%${search}%,entreprise.ilike.%${search}%`)
    }

    if (entreprise) {
      query = query.ilike('entreprise', `%${entreprise}%`)
    }

    query = query.order('nom', { ascending: true })

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json({ stagiaires: data || [] })
  } catch (error) {
    console.error('Erreur API Stagiaires GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la récupération des stagiaires' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { nom, prenom, entreprise, fonction, notes } = body

    if (!nom?.trim() || !prenom?.trim() || !entreprise?.trim()) {
      return NextResponse.json(
        { error: 'Les champs nom, prénom et entreprise sont requis' },
        { status: 400 }
      )
    }

    const duplicate = await findDuplicateStagiaire(nom.trim(), prenom.trim())
    if (duplicate) {
      return NextResponse.json(
        {
          error: `Un stagiaire existe déjà : ${duplicate.prenom} ${duplicate.nom}`,
          stagiaire: duplicate,
          duplicate: true,
        },
        { status: 409 }
      )
    }

    const { data, error } = await supabaseAdmin
      .from('stagiaires')
      .insert({
        nom: nom.trim(),
        prenom: prenom.trim(),
        entreprise: normalizeEntreprise(entreprise),
        fonction: fonction?.trim() || 'Non spécifié',
        notes: notes?.trim() || null,
      })
      .select()
      .single()

    if (error) throw error
    return NextResponse.json({ stagiaire: data }, { status: 201 })
  } catch (error) {
    console.error('Erreur API Stagiaires POST:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la création du stagiaire' },
      { status: 500 }
    )
  }
}
