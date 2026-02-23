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

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { data, error } = await supabaseAdmin
      .from('stagiaires')
      .select(`
        *,
        inscriptions (
          id,
          statut,
          date_inscription,
          presence_confirmee,
          date_presence,
          attestation_delivree,
          date_attestation,
          attestation_url,
          date_fin_validite,
          sessions (
            id,
            date,
            client,
            adresse,
            statut,
            modules (
              id,
              titre,
              code,
              duree
            )
          )
        )
      `)
      .eq('id', params.id)
      .single()

    if (error) throw error

    return NextResponse.json({ stagiaire: data })
  } catch (error) {
    console.error('Erreur API Stagiaire GET:', error)
    return NextResponse.json(
      { error: 'Stagiaire non trouvé' },
      { status: 404 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json()
    const { nom, prenom, entreprise, fonction, notes } = body

    if (!nom?.trim() || !prenom?.trim() || !entreprise?.trim()) {
      return NextResponse.json(
        { error: 'Les champs nom, prénom et entreprise sont requis' },
        { status: 400 }
      )
    }

    const { data, error } = await supabaseAdmin
      .from('stagiaires')
      .update({
        nom: nom.trim(),
        prenom: prenom.trim(),
        entreprise: normalizeEntreprise(entreprise),
        fonction: fonction?.trim() || 'Non spécifié',
        notes: notes?.trim() || null,
      })
      .eq('id', params.id)
      .select()
      .single()

    if (error) throw error
    return NextResponse.json({ stagiaire: data })
  } catch (error) {
    console.error('Erreur API Stagiaire PUT:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la mise à jour du stagiaire' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error } = await supabaseAdmin
      .from('stagiaires')
      .delete()
      .eq('id', params.id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Erreur API Stagiaire DELETE:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la suppression du stagiaire' },
      { status: 500 }
    )
  }
}
