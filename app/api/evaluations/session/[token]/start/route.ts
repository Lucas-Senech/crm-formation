import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { buildEvaluationPublicUrl } from '@/lib/evaluationToken'
import { createAnonymousQuestionnaireDraft } from '@/lib/questionnaireAnonyme'

type RouteParams = { params: Promise<{ token: string }> | { token: string } }

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { token } = await Promise.resolve(params)

    if (!token?.trim()) {
      return NextResponse.json({ error: 'Session introuvable' }, { status: 404 })
    }

    const { data: session, error } = await supabaseAdmin
      .from('sessions')
      .select('id, questionnaire_token')
      .eq('questionnaire_token', token.trim())
      .single()

    if (error || !session) {
      return NextResponse.json({ error: 'Session introuvable' }, { status: 404 })
    }

    const formToken = await createAnonymousQuestionnaireDraft(session.id)
    const origin = request.nextUrl.origin
    const url = buildEvaluationPublicUrl(formToken, origin)

    return NextResponse.json({ token: formToken, url })
  } catch (error) {
    console.error('Erreur démarrage questionnaire anonyme:', error)
    return NextResponse.json(
      { error: 'Impossible de démarrer le questionnaire' },
      { status: 500 }
    )
  }
}
