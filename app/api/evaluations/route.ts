import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from('inscriptions')
      .select(`
        id,
        evaluation,
        commentaire,
        updated_at,
        stagiaires (
          id,
          nom,
          prenom,
          email,
          entreprise
        ),
        sessions (
          id,
          date,
          client,
          adresse,
          modules (
            code,
            titre
          )
        )
      `)
      .not('evaluation', 'is', null)
      .order('updated_at', { ascending: false })

    if (error) throw error

    return NextResponse.json({ evaluations: data || [] })
  } catch (error) {
    console.error('Erreur API Evaluations GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la récupération des évaluations' },
      { status: 500 }
    )
  }
}
