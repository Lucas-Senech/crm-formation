import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function GET() {
  try {
    // Alertes recyclage (2 mois avant expiration)
    const dateDans2Mois = new Date()
    dateDans2Mois.setMonth(dateDans2Mois.getMonth() + 2)

    const { data, error } = await supabaseAdmin
      .from('inscriptions')
      .select(`
        id,
        date_fin_validite,
        stagiaires (
          nom,
          prenom,
          email
        ),
        sessions (
          modules (
            titre,
            code
          )
        )
      `)
      .not('date_fin_validite', 'is', null)
      .lte('date_fin_validite', dateDans2Mois.toISOString())
      .gte('date_fin_validite', new Date().toISOString())
      .order('date_fin_validite', { ascending: true })

    if (error) throw error

    return NextResponse.json({ alertes: data || [] })
  } catch (error) {
    console.error('Erreur API Alertes Recyclage GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la récupération des alertes' },
      { status: 500 }
    )
  }
}
