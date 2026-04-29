import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export const dynamic = 'force-dynamic'

const noStoreJsonHeaders = {
  'Cache-Control': 'private, no-store, must-revalidate',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
} as const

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
        { status: 400, headers: noStoreJsonHeaders }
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
            entreprise,
            fonction,
            notes
          )
        )
      `)
      .eq('id', sessionId)
      .single()

    if (error) {
      console.error('Erreur Supabase:', error)
      return NextResponse.json(
        { error: error.message || 'Session non trouvée' },
        { status: 404, headers: noStoreJsonHeaders }
      )
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Session non trouvée' },
        { status: 404, headers: noStoreJsonHeaders }
      )
    }

    return NextResponse.json({ session: data }, { headers: noStoreJsonHeaders })
  } catch (error: any) {
    console.error('Erreur API Session GET:', error)
    return NextResponse.json(
      { error: error.message || 'Erreur lors de la récupération de la session' },
      { status: 500, headers: noStoreJsonHeaders }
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
        { status: 400, headers: noStoreJsonHeaders }
      )
    }

    const parsedDate = new Date(date)
    if (Number.isNaN(parsedDate.getTime())) {
      return NextResponse.json(
        { error: 'Date de session invalide' },
        { status: 400, headers: noStoreJsonHeaders }
      )
    }
    const dateIso = parsedDate.toISOString()

    const { data, error } = await supabaseAdmin
      .from('sessions')
      .update({
        module_id,
        date: dateIso,
        client,
        adresse,
        formateur_id: formateur_id || null,
        places_max: places_max || 20,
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

    // Les attestations PDF sont figées : toute modification de session les rend obsolètes
    await supabaseAdmin
      .from('inscriptions')
      .update({
        attestation_delivree: false,
        attestation_url: null,
        date_attestation: null,
      })
      .eq('session_id', sessionId)

    return NextResponse.json({ session: data }, { headers: noStoreJsonHeaders })
  } catch (error) {
    console.error('Erreur API Session PUT:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la mise à jour de la session' },
      { status: 500, headers: noStoreJsonHeaders }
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
