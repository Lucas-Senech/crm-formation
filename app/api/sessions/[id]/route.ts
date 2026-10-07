import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { clampSessionPlaces, normalizeSessionPlaces } from '@/lib/sessionConstants'
import { getSessionQuestionnaireStats } from '@/lib/sessionQuestionnaire'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    // Gérer les params qui peuvent être une Promise dans Next.js 14+
    const resolvedParams = await Promise.resolve(params)
    const sessionId = resolvedParams.id

    if (!sessionId) {
      return NextResponse.json(
        { error: 'ID de session manquant' },
        { status: 400 }
      )
    }

    const { data, error } = await supabaseAdmin
      .from('sessions')
      .select(`
        *,
        modules (
          id,
          titre,
          code,
          duree,
          duree_validite,
          programme_ppt_url
        ),
        formateurs (
          id,
          nom,
          prenom,
          email
        ),
        inscriptions (
          *,
          stagiaires (
            id,
            nom,
            prenom,
            email,
            entreprise
          )
        )
      `)
      .eq('id', sessionId)
      .single()

    if (error) {
      console.error('Erreur Supabase:', error)
      return NextResponse.json(
        { error: error.message || 'Session non trouvée' },
        { status: 404 }
      )
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Session non trouvée' },
        { status: 404 }
      )
    }

    let questionnaireResponseCount = 0
    let questionnaireInscriptionsCount = 0
    try {
      const stats = await getSessionQuestionnaireStats(sessionId)
      questionnaireResponseCount = stats.responseCount
      questionnaireInscriptionsCount = stats.inscriptionsCount
    } catch (countError) {
      console.warn('Compteur questionnaires indisponible:', countError)
      const { clampSessionPlaces } = await import('@/lib/sessionConstants')
      questionnaireInscriptionsCount = clampSessionPlaces(data.places_max)
      const eligible = (data.inscriptions ?? []).filter((i: { statut?: string }) =>
        ['inscrit', 'confirme'].includes(i.statut ?? '')
      )
      questionnaireResponseCount = eligible.filter(
        (i: { questionnaire_submitted_at?: string | null }) => i.questionnaire_submitted_at
      ).length
    }

    return NextResponse.json({
      session: {
        ...normalizeSessionPlaces(data),
        questionnaireResponseCount,
        questionnaireInscriptionsCount,
      },
    })
  } catch (error: any) {
    console.error('Erreur API Session GET:', error)
    return NextResponse.json(
      { error: error.message || 'Erreur lors de la récupération de la session' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(params)
    const sessionId = resolvedParams.id

    const body = await request.json()
    const { module_id, date, client, adresse, formateur_id, places_max, statut, notes } = body

    // Validation
    if (!module_id || !date || !client || !adresse) {
      return NextResponse.json(
        { error: 'Les champs module, date, client et adresse sont requis' },
        { status: 400 }
      )
    }

    const clampedPlacesMax = clampSessionPlaces(places_max)

    const { count: inscriptionsCount } = await supabaseAdmin
      .from('inscriptions')
      .select('id', { count: 'exact', head: true })
      .eq('session_id', sessionId)

    const { data, error } = await supabaseAdmin
      .from('sessions')
      .update({
        module_id,
        date,
        client,
        adresse,
        formateur_id: formateur_id || null,
        places_max: clampedPlacesMax,
        places_disponibles: Math.max(0, clampedPlacesMax - (inscriptionsCount || 0)),
        statut: statut || 'planifiee',
        notes: notes || null,
      })
      .eq('id', sessionId)
      .select(`
        *,
        modules (
          titre,
          code
        ),
        formateurs (
          nom,
          prenom
        )
      `)
      .single()

    if (error) throw error

    return NextResponse.json({ session: normalizeSessionPlaces(data) })
  } catch (error) {
    console.error('Erreur API Session PUT:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la mise à jour de la session' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(params)
    const sessionId = resolvedParams.id

    const { error } = await supabaseAdmin
      .from('sessions')
      .delete()
      .eq('id', sessionId)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Erreur API Session DELETE:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la suppression de la session' },
      { status: 500 }
    )
  }
}
