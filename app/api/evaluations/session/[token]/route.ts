import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { countSubmittedAnonymousForSession } from '@/lib/questionnaireAnonyme'

type RouteParams = { params: Promise<{ token: string }> | { token: string } }

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { token } = await Promise.resolve(params)

    if (!token?.trim()) {
      return NextResponse.json({ error: 'Session introuvable' }, { status: 404 })
    }

    const { data: session, error } = await supabaseAdmin
      .from('sessions')
      .select(`
        id,
        date,
        client,
        adresse,
        questionnaire_token,
        modules (code, titre)
      `)
      .eq('questionnaire_token', token.trim())
      .single()

    if (error || !session) {
      return NextResponse.json({ error: 'Session introuvable' }, { status: 404 })
    }

    const responseCount = await countSubmittedAnonymousForSession(session.id)

    const module = Array.isArray(session.modules) ? session.modules[0] : session.modules

    return NextResponse.json({
      session: {
        id: session.id,
        date: session.date,
        client: session.client,
        adresse: session.adresse,
        module,
      },
      responseCount,
    })
  } catch (error) {
    console.error('Erreur API session questionnaire publique:', error)
    return NextResponse.json(
      { error: 'Erreur lors du chargement de la session' },
      { status: 500 }
    )
  }
}
