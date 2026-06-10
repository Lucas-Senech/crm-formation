import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { randomUUID } from 'crypto'

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const token = randomUUID()

    const { data, error } = await supabaseAdmin
      .from('inscriptions')
      .update({ token_evaluation: token })
      .eq('id', params.id)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ 
      success: true, 
      inscription: data,
      token 
    })
  } catch (error) {
    console.error('Erreur API Token POST:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la génération du token' },
      { status: 500 }
    )
  }
}
