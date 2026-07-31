import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { buildEvaluationPublicUrl } from '@/lib/evaluationToken'
import {
  allocateQuestionnaireTokenForSession,
  getSessionQuestionnaireStats,
} from '@/lib/sessionQuestionnaire'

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

    let formToken: string
    try {
      formToken = await allocateQuestionnaireTokenForSession(session.id)
    } catch (err) {
      if (err instanceof Error) {
        if (err.message === 'NO_INSCRIPTIONS') {
          return NextResponse.json(
            { error: 'Aucun stagiaire inscrit pour cette session.' },
            { status: 400 }
          )
        }
        if (err.message === 'SESSION_FULL') {
          return NextResponse.json(
            {
              error:
                'Tous les questionnaires ont déjà été remplis pour cette session (1 par inscrit).',
            },
            { status: 409 }
          )
        }
      }
      throw err
    }

    const origin = request.nextUrl.origin
    const url = buildEvaluationPublicUrl(formToken, origin)
    const stats = await getSessionQuestionnaireStats(session.id)

    return NextResponse.json({ token: formToken, url, ...stats })
  } catch (error) {
    console.error('Erreur démarrage questionnaire anonyme:', error)
    return NextResponse.json(
      { error: 'Impossible de démarrer le questionnaire' },
      { status: 500 }
    )
  }
}
