import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const search = searchParams.get('search')
    const statut = searchParams.get('statut')

    let query = supabaseAdmin
      .from('sessions')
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

    if (search) {
      query = query.or(`client.ilike.%${search}%,adresse.ilike.%${search}%,modules.titre.ilike.%${search}%`)
    }

    if (statut) {
      query = query.eq('statut', statut)
    }

    query = query.order('date', { ascending: false })

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json({ sessions: data || [] })
  } catch (error) {
    console.error('Erreur API Sessions GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la récupération des sessions' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { module_id, date, client, adresse, formateur_id, places_max, statut, notes } = body

    // Validation
    if (!module_id || !date || !client || !adresse) {
      return NextResponse.json(
        { error: 'Les champs module, date, client et adresse sont requis' },
        { status: 400 }
      )
    }

    const parsedDate = new Date(date)
    if (Number.isNaN(parsedDate.getTime())) {
      return NextResponse.json({ error: 'Date de session invalide' }, { status: 400 })
    }
    const dateIso = parsedDate.toISOString()

    const { data, error } = await supabaseAdmin
      .from('sessions')
      .insert({
        module_id,
        date: dateIso,
        client,
        adresse,
        formateur_id: formateur_id || null,
        places_max: places_max || 20,
        places_disponibles: places_max || 20,
        statut: statut || 'planifiee',
        notes: notes || null,
      })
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

    return NextResponse.json({ session: data }, { status: 201 })
  } catch (error) {
    console.error('Erreur API Sessions POST:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la création de la session' },
      { status: 500 }
    )
  }
}
