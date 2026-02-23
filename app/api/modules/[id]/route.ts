import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { data, error } = await supabaseAdmin
      .from('modules')
      .select(`
        id,
        code,
        titre,
        description,
        duree,
        duree_unite,
        programme_pdf_url,
        programme_ppt_url,
        prix,
        prerequis,
        objectifs,
        contenu,
        duree_validite,
        actif,
        sessions (
          id,
          date,
          client,
          adresse,
          statut,
          places_disponibles,
          places_max
        )
      `)
      .eq('id', params.id)
      .single()

    if (error) throw error

    return NextResponse.json({ module: data })
  } catch (error) {
    console.error('Erreur API Module GET:', error)
    return NextResponse.json(
      { error: 'Module non trouvé' },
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
      .update({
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
      .eq('id', params.id)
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

    return NextResponse.json({ module: data })
  } catch (error) {
    console.error('Erreur API Module PUT:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la mise à jour du module' },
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
      .from('modules')
      .delete()
      .eq('id', params.id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Erreur API Module DELETE:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la suppression du module' },
      { status: 500 }
    )
  }
}
