import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

// Fonction pour normaliser les noms de colonnes (insensible à la casse, accents, espaces)
function normalizeKey(key: string): string {
  if (!key) return key
  // Convertir en minuscules et supprimer les accents
  const normalized = key
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, '_')
  
  // Mapping des variantes courantes
  const mapping: Record<string, string> = {
    'nom': 'nom',
    'name': 'nom',
    'lastname': 'nom',
    'prenom': 'prenom',
    'prenom_nom': 'prenom', // Si les colonnes sont inversées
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
  
  return mapping[normalized] || normalized
}

// Fonction pour extraire une valeur d'un objet avec normalisation des clés
function getValue(obj: any, possibleKeys: string[]): any {
  // Essayer d'abord les clés exactes
  for (const key of possibleKeys) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') {
      return obj[key]
    }
  }
  
  // Si pas trouvé, chercher avec normalisation
  const objKeys = Object.keys(obj)
  for (const objKey of objKeys) {
    const normalized = normalizeKey(objKey)
    if (possibleKeys.includes(normalized)) {
      const value = obj[objKey]
      if (value !== undefined && value !== null && value !== '') {
        return value
      }
    }
  }
  
  return null
}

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

// Fonction pour parser différents formats de dates
function parseDate(dateValue: any): string | null {
  if (!dateValue) return null
  
  // Si c'est un nombre (format Excel), le convertir en date
  if (typeof dateValue === 'number') {
    // Excel stocke les dates comme nombre de jours depuis 1900-01-01
    // Mais il y a un bug Excel : il considère 1900 comme année bissextile
    const excelEpoch = new Date(1899, 11, 30) // 30 décembre 1899
    const date = new Date(excelEpoch.getTime() + dateValue * 86400000)
    if (!isNaN(date.getTime())) {
      return date.toISOString().split('T')[0]
    }
    return null
  }
  
  if (typeof dateValue !== 'string') return null
  
  const dateStr = dateValue.trim()
  if (!dateStr || dateStr === 'null' || dateStr === 'undefined' || dateStr === '') {
    return null
  }
  
  // Essayer le format ISO d'abord (YYYY-MM-DD)
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const parsed = new Date(dateStr)
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString().split('T')[0]
    }
  }
  
  // Essayer le format DD/MM/YYYY ou DD-MM-YYYY
  const matchFR = dateStr.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})$/)
  if (matchFR) {
    const day = parseInt(matchFR[1], 10)
    const month = parseInt(matchFR[2], 10) - 1 // Les mois sont 0-indexés en JS
    const year = parseInt(matchFR[3], 10)
    const parsed = new Date(year, month, day)
    if (!isNaN(parsed.getTime()) && 
        parsed.getDate() === day && 
        parsed.getMonth() === month && 
        parsed.getFullYear() === year) {
      return parsed.toISOString().split('T')[0]
    }
  }
  
  // Essayer le format DD/MM/YY
  const matchFRShort = dateStr.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{2})$/)
  if (matchFRShort) {
    const day = parseInt(matchFRShort[1], 10)
    const month = parseInt(matchFRShort[2], 10) - 1
    let year = parseInt(matchFRShort[3], 10)
    // Si l'année est < 50, on suppose 20XX, sinon 19XX
    year = year < 50 ? 2000 + year : 1900 + year
    const parsed = new Date(year, month, day)
    if (!isNaN(parsed.getTime()) && 
        parsed.getDate() === day && 
        parsed.getMonth() === month) {
      return parsed.toISOString().split('T')[0]
    }
  }
  
  // Essayer avec le constructeur Date natif (gère plusieurs formats)
  const parsed = new Date(dateStr)
  if (!isNaN(parsed.getTime())) {
    // Vérifier que la date est valide (éviter les dates comme "Invalid Date")
    const year = parsed.getFullYear()
    if (year >= 1900 && year <= 2100) {
      return parsed.toISOString().split('T')[0]
    }
  }
  
  return null
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { stagiaires } = body

    if (!Array.isArray(stagiaires) || stagiaires.length === 0) {
      return NextResponse.json(
        { error: 'Un tableau de stagiaires est requis' },
        { status: 400 }
      )
    }

    // Préparer les données pour l'insertion avec normalisation des clés
    const stagiairesToInsert = stagiaires.map((s: any, index: number) => {
      // Normaliser toutes les clés de l'objet
      const normalized: any = {}
      Object.keys(s).forEach(key => {
        if (key) {
          const normalizedKey = normalizeKey(key)
          let value = s[key]
          // Nettoyer les valeurs : convertir les chaînes vides en null
          if (typeof value === 'string') {
            value = value.trim()
            if (value === '' || value === 'null' || value === 'undefined') {
              value = null
            }
          }
          normalized[normalizedKey] = value
        }
      })
      
      // Extraire les valeurs avec plusieurs variantes possibles
      const nom = getValue(normalized, ['nom']) || getValue(s, ['nom', 'Nom', 'NOM', 'name', 'Name']) || ''
      const prenom = getValue(normalized, ['prenom']) || getValue(s, ['prenom', 'Prénom', 'PRENOM', 'firstname', 'Firstname']) || ''
      const email = getValue(normalized, ['email']) || getValue(s, ['email', 'Email', 'EMAIL', 'mail', 'Mail']) || ''
      const fonction = getValue(normalized, ['fonction']) || getValue(s, ['fonction', 'Fonction', 'poste', 'Poste', 'job', 'Job']) || 'Non spécifié'
      
      // Nettoyer et valider l'email
      const emailClean = typeof email === 'string' ? email.trim().toLowerCase() : ''
      
      // Traiter la date de naissance si présente - chercher dans toutes les variantes possibles
      let dateNaissance = getValue(normalized, ['date_naissance']) || 
                         getValue(s, [
                           'date_naissance', 'Date de naissance', 'date_de_naissance', 
                           'naissance', 'Naissance', 'date_naiss', 'date_naiss',
                           'birthdate', 'Birthdate', 'Birth Date', 'birth_date',
                           'date', 'Date', 'dob', 'DOB', 'date_of_birth'
                         ]) || 
                         null
      
      // Si toujours null, chercher dans toutes les clés normalisées
      if (!dateNaissance) {
        const allKeys = Object.keys(normalized)
        for (const key of allKeys) {
          if (key.includes('naissance') || key.includes('birth') || key.includes('dob') || 
              (key.includes('date') && !key.includes('inscription'))) {
            dateNaissance = normalized[key]
            break
          }
        }
      }
      
      // Si toujours null, chercher dans les clés originales
      if (!dateNaissance) {
        const originalKeys = Object.keys(s)
        for (const key of originalKeys) {
          const keyLower = key.toLowerCase()
          if (keyLower.includes('naissance') || keyLower.includes('birth') || 
              keyLower.includes('dob') || (keyLower.includes('date') && !keyLower.includes('inscription'))) {
            dateNaissance = s[key]
            break
          }
        }
      }
      
      if (dateNaissance) {
        dateNaissance = parseDate(dateNaissance)
      }
      
      return {
        nom: typeof nom === 'string' ? nom.trim() : '',
        prenom: typeof prenom === 'string' ? prenom.trim() : '',
        email: emailClean,
        date_naissance: dateNaissance,
        sexe: getValue(normalized, ['sexe']) || getValue(s, ['sexe', 'Sexe', 'gender', 'Gender']) || null,
        telephone: getValue(normalized, ['telephone']) || getValue(s, ['telephone', 'Téléphone', 'TEL', 'tel', 'Tel', 'phone', 'Phone']) || null,
        niveau_etude: getValue(normalized, ['niveau_etude']) || getValue(s, ['niveau_etude', 'Niveau d\'étude', 'niveau']) || null,
        entreprise: normalizeEntreprise(
          getValue(normalized, ['entreprise']) || getValue(s, ['entreprise', 'Entreprise', 'company', 'Company'])
        ),
        fonction: typeof fonction === 'string' ? fonction.trim() : 'Non spécifié',
        notes: getValue(normalized, ['notes']) || getValue(s, ['notes', 'Notes', 'note', 'Note']) || null,
      }
    })

    // Validation des champs requis avec messages d'erreur détaillés
    const invalidIndex = stagiairesToInsert.findIndex(
      (s) => !s.nom || !s.prenom || !s.email || !s.fonction
    )
    if (invalidIndex !== -1) {
      const invalid = stagiairesToInsert[invalidIndex]
      const missingFields = []
      if (!invalid.nom) missingFields.push('nom')
      if (!invalid.prenom) missingFields.push('prenom')
      if (!invalid.email) missingFields.push('email')
      if (!invalid.fonction) missingFields.push('fonction')
      
      return NextResponse.json(
        { 
          error: `Ligne ${invalidIndex + 1}: Les champs suivants sont manquants ou invalides: ${missingFields.join(', ')}. Vérifiez que les colonnes de votre fichier sont correctement nommées (nom, prenom, email, fonction).` 
        },
        { status: 400 }
      )
    }

    // Fonction pour normaliser les noms (pour la comparaison)
    const normalizeName = (name: string): string => {
      return name.trim().toLowerCase().replace(/\s+/g, ' ')
    }

    // Fonction pour calculer la distance de Levenshtein
    const levenshteinDistance = (str1: string, str2: string): number => {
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
            matrix[i - 1][j] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j - 1] + cost
          )
        }
      }
      
      return matrix[len1][len2]
    }

    // Fonction pour calculer la similarité (0 à 1)
    const similarity = (str1: string, str2: string): number => {
      const normalized1 = normalizeName(str1)
      const normalized2 = normalizeName(str2)
      
      if (normalized1 === normalized2) return 1
      
      const maxLen = Math.max(normalized1.length, normalized2.length)
      if (maxLen === 0) return 1
      
      const distance = levenshteinDistance(normalized1, normalized2)
      return 1 - (distance / maxLen)
    }

    const SIMILARITY_THRESHOLD = 0.85 // 85% de similarité minimum

    // Fonction pour vérifier si un stagiaire existe déjà (avec détection de fautes de frappe)
    const findDuplicateStagiaire = async (nom: string, prenom: string, date_naissance: string | null, sexe: string | null) => {
      try {
        // Récupérer tous les stagiaires pour faire le fuzzy matching
        const { data: allCandidates, error } = await supabaseAdmin
          .from('stagiaires')
          .select('*')
        
        if (error) return null
        if (!allCandidates || allCandidates.length === 0) return null
        
        // Filtrer les candidats avec similarité élevée
        const potentialDuplicates = allCandidates.filter(candidate => {
          const nomSimilarity = similarity(nom, candidate.nom)
          const prenomSimilarity = similarity(prenom, candidate.prenom)
          
          // Les deux doivent être similaires
          if (nomSimilarity < SIMILARITY_THRESHOLD || prenomSimilarity < SIMILARITY_THRESHOLD) {
            return false
          }
          
          // Vérifier date_naissance
          if (date_naissance) {
            if (candidate.date_naissance !== date_naissance) {
              return false
            }
          }
          
          // Vérifier sexe
          if (sexe) {
            if (candidate.sexe !== sexe) {
              return false
            }
          }
          
          return true
        })
        
        // Si plusieurs candidats, prendre celui avec la plus haute similarité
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
        return null
      }
    }

    // Insérer les stagiaires un par un pour avoir des messages d'erreur détaillés
    const results = []
    const errors: string[] = []
    const updated: string[] = []
    
    for (let i = 0; i < stagiairesToInsert.length; i++) {
      const stagiaire = stagiairesToInsert[i]
      try {
        // Vérifier si un doublon existe
        const duplicate = await findDuplicateStagiaire(
          stagiaire.nom,
          stagiaire.prenom,
          stagiaire.date_naissance,
          stagiaire.sexe
        )
        
        if (duplicate) {
          // Stagiaire existe déjà, ajouter un message d'information
          errors.push(`Ligne ${i + 1} (${stagiaire.prenom} ${stagiaire.nom}): Stagiaire existe déjà - ${duplicate.prenom} ${duplicate.nom} (${duplicate.email || 'email non renseigné'})`)
        } else {
          // Aucun doublon, créer un nouveau stagiaire
          const { data, error } = await supabaseAdmin
            .from('stagiaires')
            .insert(stagiaire)
            .select()
            .single()

          if (error) {
            if (error.code === '23505') {
              errors.push(`Ligne ${i + 1} (${stagiaire.prenom} ${stagiaire.nom}): Email déjà existant (${stagiaire.email})`)
            } else {
              errors.push(`Ligne ${i + 1} (${stagiaire.prenom} ${stagiaire.nom}): ${error.message || 'Erreur inconnue'}`)
            }
          } else if (data) {
            results.push(data)
          }
        }
      } catch (err: any) {
        errors.push(`Ligne ${i + 1} (${stagiaire.prenom} ${stagiaire.nom}): ${err.message || 'Erreur lors de l\'insertion'}`)
      }
    }

    if (results.length === 0 && errors.length > 0) {
      return NextResponse.json(
        { 
          error: 'Aucun stagiaire n\'a pu être importé',
          details: errors
        },
        { status: 400 }
      )
    }

    // Construire le message de résultat
    let message = `${results.length} stagiaire(s) traité(s) avec succès.`
    if (updated.length > 0) {
      message += ` ${updated.length} stagiaire(s) existant(s) mis à jour.`
    }
    if (errors.length > 0) {
      message += ` ${errors.length} erreur(s) rencontrée(s).`
    }
    
    const allMessages = [...updated, ...errors]
    
    if (allMessages.length > 0) {
      return NextResponse.json(
        { 
          success: true,
          count: results.length,
          stagiaires: results,
          warnings: allMessages,
          message: message
        },
        { status: 201 }
      )
    }

    return NextResponse.json(
      { 
        success: true, 
        count: results.length,
        stagiaires: results 
      },
      { status: 201 }
    )
  } catch (error: any) {
    console.error('Erreur API Stagiaires Bulk POST:', error)
    return NextResponse.json(
      { 
        error: 'Erreur lors de l\'import en masse',
        details: error.message || 'Erreur inconnue'
      },
      { status: 500 }
    )
  }
}
