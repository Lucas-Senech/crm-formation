import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from('formateurs')
      .select('*')
      .order('nom', { ascending: true })

    if (error) throw error

    return NextResponse.json({ formateurs: data || [] })
  } catch (error) {
    console.error('Erreur API Formateurs GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la récupération des formateurs' },
      { status: 500 }
    )
  }
}
