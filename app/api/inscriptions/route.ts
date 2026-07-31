import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { createEvaluationToken } from '@/lib/evaluationToken'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const session_id = searchParams.get('session_id')
    const stagiaire_id = searchParams.get('stagiaire_id')

    let query = supabaseAdmin
      .from('inscriptions')
      .select(`
        *,
        stagiaires (*),
        sessions (
          *,
          modules (*)
        )
      `)

    if (session_id) {
      query = query.eq('session_id', session_id)
    }

    if (stagiaire_id) {
      query = query.eq('stagiaire_id', stagiaire_id)
    }

    query = query.order('date_inscription', { ascending: false })

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json({ inscriptions: data || [] })
  } catch (error) {
    console.error('Erreur API Inscriptions GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la récupération des inscriptions' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { stagiaire_id, session_id, statut } = body

    // Validation
    if (!stagiaire_id || !session_id) {
      return NextResponse.json(
        { error: 'Les champs stagiaire et session sont requis' },
        { status: 400 }
      )
    }

    // Vérifier si l'inscription existe déjà (sans .single() pour éviter les erreurs si elle n'existe pas)
    const { data: existing, error: existingError } = await supabaseAdmin
      .from('inscriptions')
      .select('id')
      .eq('stagiaire_id', stagiaire_id)
      .eq('session_id', session_id)
      .maybeSingle()

    // Si une inscription existe déjà, retourner une erreur
    if (existing && !existingError) {
      return NextResponse.json(
        { error: 'Ce stagiaire est déjà inscrit à cette session' },
        { status: 409 }
      )
    }

    // Récupérer la session pour vérifier les places disponibles et calculer la date de fin de validité
    const { data: session, error: sessionError } = await supabaseAdmin
      .from('sessions')
      .select(`
        *,
        modules (
          duree_validite
        )
      `)
      .eq('id', session_id)
      .single()

    if (sessionError || !session) {
      console.error('Erreur récupération session:', sessionError)
      return NextResponse.json(
        { error: 'Session non trouvée' },
        { status: 404 }
      )
    }

    // Vérifier les places disponibles
    const { count: inscriptionsCount } = await supabaseAdmin
      .from('inscriptions')
      .select('id', { count: 'exact', head: true })
      .eq('session_id', session_id)
      .in('statut', ['inscrit', 'confirme'])

    const placesDisponibles = (session.places_max || 0) - (inscriptionsCount || 0)

    if (placesDisponibles <= 0) {
      return NextResponse.json(
        { error: 'Aucune place disponible pour cette session' },
        { status: 400 }
      )
    }

    let dateFinValidite = null
    // Accéder à duree_validite depuis le module (relation)
    // Avec .single(), modules est un objet, pas un tableau
    const moduleDureeValidite = session.modules?.duree_validite
    
    if (moduleDureeValidite) {
      const date = new Date()
      date.setMonth(date.getMonth() + moduleDureeValidite)
      dateFinValidite = date.toISOString()
    }

    const { data, error } = await supabaseAdmin
      .from('inscriptions')
      .insert({
        stagiaire_id,
        session_id,
        statut: statut || 'inscrit',
        date_fin_validite: dateFinValidite,
        token_evaluation: createEvaluationToken(),
      })
      .select(`
        *,
        stagiaires (*),
        sessions (
          *,
          modules (*)
        )
      `)
      .single()

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          { error: 'Ce stagiaire est déjà inscrit à cette session' },
          { status: 409 }
        )
      }
      throw error
    }

    return NextResponse.json({ inscription: data }, { status: 201 })
  } catch (error) {
    console.error('Erreur API Inscriptions POST:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la création de l\'inscription' },
      { status: 500 }
    )
  }
}
