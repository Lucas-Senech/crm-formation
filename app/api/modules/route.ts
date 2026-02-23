import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const search = searchParams.get('search')
    const actif = searchParams.get('actif')

    let query = supabaseAdmin.from('modules').select('*')

    if (search) {
      query = query.or(`code.ilike.%${search}%,titre.ilike.%${search}%,description.ilike.%${search}%`)
    }

    if (actif !== null && actif !== undefined) {
      query = query.eq('actif', actif === 'true')
    }

    query = query.order('code', { ascending: true })

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json({ modules: data || [] })
  } catch (error) {
    console.error('Erreur API Modules GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la récupération des modules' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { titre, code, description, duree, duree_unite, programme_pdf_url, programme_ppt_url, prix, prerequis, objectifs, contenu, duree_validite, actif } = body

    // Validation
    if (!titre || !code || !duree) {
      return NextResponse.json(
        { error: 'Les champs titre, code et durée sont requis' },
        { status: 400 }
      )
    }

    // Convertir la durée en minutes si nécessaire
    let dureeEnMinutes = duree
    if (duree_unite === 'heures') {
      dureeEnMinutes = Math.round(duree * 60)
    }

    const { data, error } = await supabaseAdmin
      .from('modules')
      .insert({
        titre,
        code,
        description: description || null,
        duree: dureeEnMinutes,
        duree_unite: duree_unite || 'minutes',
        programme_pdf_url: programme_pdf_url || null,
        programme_ppt_url: programme_ppt_url || null,
        prix: prix || null,
        prerequis: prerequis || null,
        objectifs: objectifs || null,
        contenu: contenu || null,
        duree_validite: duree_validite || null,
        actif: actif !== undefined ? actif : true,
      })
      .select()
      .single()

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          { error: 'Un module avec ce code existe déjà' },
          { status: 409 }
        )
      }
      throw error
    }

    return NextResponse.json({ module: data }, { status: 201 })
  } catch (error) {
    console.error('Erreur API Modules POST:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la création du module' },
      { status: 500 }
    )
  }
}
