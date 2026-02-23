import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { data, error } = await supabaseAdmin
      .from('inscriptions')
      .select(`
        *,
        stagiaires (*),
        sessions (
          *,
          modules (*)
        )
      `)
      .eq('id', params.id)
      .single()

    if (error) throw error

    return NextResponse.json({ inscription: data })
  } catch (error) {
    console.error('Erreur API Inscription GET:', error)
    return NextResponse.json(
      { error: 'Inscription non trouvée' },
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
    const { statut, attestation_delivree, date_attestation, attestation_url, notes } = body

    const updateData: any = {}
    if (statut !== undefined) updateData.statut = statut
    if (attestation_delivree !== undefined) updateData.attestation_delivree = attestation_delivree
    if (date_attestation !== undefined) updateData.date_attestation = date_attestation
    if (attestation_url !== undefined) updateData.attestation_url = attestation_url
    if (notes !== undefined) updateData.notes = notes

    const { data, error } = await supabaseAdmin
      .from('inscriptions')
      .update(updateData)
      .eq('id', params.id)
      .select(`
        *,
        stagiaires (*),
        sessions (
          *,
          modules (*)
        )
      `)
      .single()

    if (error) throw error

    return NextResponse.json({ inscription: data })
  } catch (error) {
    console.error('Erreur API Inscription PUT:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la mise à jour de l\'inscription' },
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
      .from('inscriptions')
      .delete()
      .eq('id', params.id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Erreur API Inscription DELETE:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la suppression de l\'inscription' },
      { status: 500 }
    )
  }
}
