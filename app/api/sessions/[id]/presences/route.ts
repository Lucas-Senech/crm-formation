import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json()
    const { presences } = body // Array of { inscription_id, present: boolean }

    if (!Array.isArray(presences)) {
      return NextResponse.json(
        { error: 'Un tableau de présences est requis' },
        { status: 400 }
      )
    }

    const updates = presences.map((p: { inscription_id: string; present: boolean }) => ({
      id: p.inscription_id,
      presence_confirmee: p.present,
      date_presence: p.present ? new Date().toISOString() : null,
    }))

    const promises = updates.map(update =>
      supabaseAdmin
        .from('inscriptions')
        .update({
          presence_confirmee: update.presence_confirmee,
          date_presence: update.date_presence,
        })
        .eq('id', update.id)
    )

    await Promise.all(promises)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Erreur API Présences PUT:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la mise à jour des présences' },
      { status: 500 }
    )
  }
}
