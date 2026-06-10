import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET(
  request: NextRequest,
  { params }: { params: { token: string } }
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
      .eq('token_evaluation', params.token)
      .single()

    if (error || !data) {
      return NextResponse.json(
        { error: 'Token invalide' },
        { status: 404 }
      )
    }

    return NextResponse.json({ inscription: data })
  } catch (error) {
    console.error('Erreur API Évaluation GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la récupération de l\'évaluation' },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const body = await request.json()
    const { evaluation, commentaire } = body

    // Validation
    if (!evaluation || evaluation < 1 || evaluation > 10) {
      return NextResponse.json(
        { error: 'La note doit être entre 1 et 10' },
        { status: 400 }
      )
    }

    const { data, error } = await supabaseAdmin
      .from('inscriptions')
      .update({
        evaluation: parseInt(evaluation),
        commentaire: commentaire || null,
      })
      .eq('token_evaluation', params.token)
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
    console.error('Erreur API Évaluation POST:', error)
    return NextResponse.json(
      { error: 'Erreur lors de l\'enregistrement de l\'évaluation' },
      { status: 500 }
    )
  }
}
