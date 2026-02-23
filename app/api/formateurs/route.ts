import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from('formateurs')
      .select('id, nom, prenom')
      .order('nom', { ascending: true })
      .range(0, 999)

    if (error) throw error

    const res = NextResponse.json({ formateurs: data || [] })
    res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate')
    return res
  } catch (error) {
    console.error('Erreur API Formateurs GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la récupération des formateurs' },
      { status: 500 }
    )
  }
}
