import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { clampSessionPlaces, normalizeSessionPlaces } from '@/lib/sessionConstants'

function escapeIlike(value: string): string {
  return value.replace(/[%_,]/g, (char) => `\\${char}`)
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const search = searchParams.get('search')?.trim()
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
      const pattern = `%${escapeIlike(search)}%`
      const filters = [
        `client.ilike.${pattern}`,
        `adresse.ilike.${pattern}`,
      ]

      const [{ data: matchingModules }, { data: matchingFormateurs }] = await Promise.all([
        supabaseAdmin
          .from('modules')
          .select('id')
          .or(`titre.ilike.${pattern},code.ilike.${pattern}`),
        supabaseAdmin
          .from('formateurs')
          .select('id')
          .or(`nom.ilike.${pattern},prenom.ilike.${pattern}`),
      ])

      const moduleIds = matchingModules?.map((module) => module.id) ?? []
      const formateurIds = matchingFormateurs?.map((formateur) => formateur.id) ?? []

      if (moduleIds.length > 0) {
        filters.push(`module_id.in.(${moduleIds.join(',')})`)
      }
      if (formateurIds.length > 0) {
        filters.push(`formateur_id.in.(${formateurIds.join(',')})`)
      }

      query = query.or(filters.join(','))
    }

    if (statut) {
      query = query.eq('statut', statut)
    }

    query = query.order('date', { ascending: false })

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json({
      sessions: (data || []).map((session) => normalizeSessionPlaces(session)),
    })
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

    const { data, error } = await supabaseAdmin
      .from('sessions')
      .insert({
        module_id,
        date,
        client,
        adresse,
        formateur_id: formateur_id || null,
        places_max: clampSessionPlaces(places_max),
        places_disponibles: clampSessionPlaces(places_max),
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
