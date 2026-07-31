import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { createEvaluationToken, buildEvaluationPublicUrl } from '@/lib/evaluationToken'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { data, error } = await supabaseAdmin
      .from('inscriptions')
      .select('id, token_evaluation, questionnaire_submitted_at')
      .eq('id', params.id)
      .single()

    if (error || !data) {
      return NextResponse.json({ error: 'Inscription non trouvée' }, { status: 404 })
    }

    let token = data.token_evaluation
    if (!token) {
      token = createEvaluationToken()
      const { error: updateError } = await supabaseAdmin
        .from('inscriptions')
        .update({ token_evaluation: token })
        .eq('id', params.id)

      if (updateError) throw updateError
    }

    const origin = request.nextUrl.origin
    return NextResponse.json({
      token,
      url: buildEvaluationPublicUrl(token, origin),
      alreadySubmitted: Boolean(data.questionnaire_submitted_at),
    })
  } catch (error) {
    console.error('Erreur API Token GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la récupération du lien questionnaire' },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const token = createEvaluationToken()
    const origin = request.nextUrl.origin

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
      token,
      url: buildEvaluationPublicUrl(token, origin),
    })
  } catch (error) {
    console.error('Erreur API Token POST:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la génération du token' },
      { status: 500 }
    )
  }
}
