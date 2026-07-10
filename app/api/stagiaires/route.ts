import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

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

// Fonction pour vérifier si un stagiaire existe déjà (basé sur nom, prénom, date_naissance, sexe)
// Utilise la similarité pour détecter les fautes de frappe
async function findDuplicateStagiaire(nom: string, prenom: string, date_naissance: string | null, sexe: string | null) {
  try {
    // Normaliser les noms pour la comparaison
    const nomNormalized = normalizeName(nom)
    const prenomNormalized = normalizeName(prenom)
    
    // Récupérer tous les candidats avec un nom/prénom similaire (recherche large)
    // On récupère plus de candidats pour pouvoir faire le fuzzy matching
    const { data: allCandidates, error } = await supabaseAdmin
      .from('stagiaires')
      .select('*')
    
    if (error) {
      console.error('Erreur lors de la recherche de doublon:', error)
      return null
    }
    
    if (!allCandidates || allCandidates.length === 0) {
      return null
    }
    
    // Filtrer les candidats avec similarité élevée pour nom ET prénom
    const potentialDuplicates = allCandidates.filter(candidate => {
      const candidateNomNorm = normalizeName(candidate.nom)
      const candidatePrenomNorm = normalizeName(candidate.prenom)
      
      // Calculer la similarité pour nom et prénom
      const nomSimilarity = similarity(nom, candidate.nom)
      const prenomSimilarity = similarity(prenom, candidate.prenom)
      
      // Les deux doivent être similaires (au-dessus du seuil)
      if (nomSimilarity < SIMILARITY_THRESHOLD || prenomSimilarity < SIMILARITY_THRESHOLD) {
        return false
      }
      
      // Vérifier date_naissance : si fournie, doit correspondre exactement
      if (date_naissance) {
        if (candidate.date_naissance !== date_naissance) {
          return false
        }
      }
      // Si date_naissance n'est pas fournie, on accepte les candidats avec ou sans date_naissance
      
      // Vérifier sexe : si fourni, doit correspondre exactement
      if (sexe) {
        if (candidate.sexe !== sexe) {
          return false
        }
      }
      // Si sexe n'est pas fourni, on accepte les candidats avec ou sans sexe
      
      return true
    })
    
    // Si plusieurs candidats, prendre celui avec la plus haute similarité
    if (potentialDuplicates.length > 0) {
      // Trier par similarité totale (nom + prénom)
      potentialDuplicates.sort((a, b) => {
        const simA = similarity(nom, a.nom) + similarity(prenom, a.prenom)
        const simB = similarity(nom, b.nom) + similarity(prenom, b.prenom)
        return simB - simA
      })
      
      return potentialDuplicates[0]
    }
    
    return null
  } catch (error) {
    console.error('Erreur lors de la recherche de doublon:', error)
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
      query = query.or(`nom.ilike.%${search}%,prenom.ilike.%${search}%,email.ilike.%${search}%`)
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
    const { nom, prenom, email, date_naissance, sexe, telephone, niveau_etude, entreprise, fonction, notes } = body

    // Validation
    if (!nom || !prenom) {
      return NextResponse.json(
        { error: 'Les champs nom et prénom sont requis' },
        { status: 400 }
      )
    }

    const emailNormalized = typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : null
    const fonctionNormalized = typeof fonction === 'string' && fonction.trim() ? fonction.trim() : null

    // Vérifier si un doublon existe (même nom, prénom, date_naissance, sexe)
    const duplicate = await findDuplicateStagiaire(nom, prenom, date_naissance || null, sexe || null)
    
    if (duplicate) {
      // Retourner un message indiquant que le stagiaire existe déjà
      return NextResponse.json(
        { 
          error: `Un stagiaire existe déjà avec ces informations : ${duplicate.prenom} ${duplicate.nom} (${duplicate.email || 'email non renseigné'})`,
          stagiaire: duplicate,
          duplicate: true
        },
        { status: 409 }
      )
    }

    // Aucun doublon trouvé, créer un nouveau stagiaire
    const { data, error } = await supabaseAdmin
      .from('stagiaires')
      .insert({
        nom,
        prenom,
        email: emailNormalized,
        date_naissance: date_naissance || null,
        sexe: sexe || null,
        telephone: telephone || null,
        niveau_etude: niveau_etude || null,
        entreprise: normalizeEntreprise(entreprise) || 'Non spécifié',
        fonction: fonctionNormalized,
        notes: notes || null,
      })
      .select()
      .single()

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          { error: 'Un stagiaire avec cet email existe déjà' },
          { status: 409 }
        )
      }
      throw error
    }

    return NextResponse.json({ stagiaire: data }, { status: 201 })
  } catch (error) {
    console.error('Erreur API Stagiaires POST:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la création du stagiaire' },
      { status: 500 }
    )
  }
}
