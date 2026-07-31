import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import {
  validateQuestionnaireReponses,
  type QuestionnaireReponses,
} from '@/lib/formationQuestionnaire'
import {
  findAnonymousQuestionnaireByToken,
  submitAnonymousQuestionnaire,
  toPublicQuestionnairePayload,
} from '@/lib/questionnaireAnonyme'

type RouteParams = { params: Promise<{ token: string }> | { token: string } }

function stripLegacyInscriptionIdentity(data: Record<string, unknown>) {
  const { stagiaires: _stagiaires, ...rest } = data
  return rest
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { token } = await Promise.resolve(params)

    if (!token?.trim()) {
      return NextResponse.json({ error: 'Lien invalide ou expiré' }, { status: 404 })
    }

    const anonymous = await findAnonymousQuestionnaireByToken(token)
    if (anonymous) {
      return NextResponse.json({ inscription: toPublicQuestionnairePayload(anonymous) })
    }

    const { data, error } = await supabaseAdmin
      .from('inscriptions')
      .select(`
        id,
        evaluation,
        commentaire,
        questionnaire_reponses,
        questionnaire_submitted_at,
        token_evaluation,
        sessions (
          date,
          client,
          modules (titre, code)
        )
      `)
      .eq('token_evaluation', token.trim())
      .single()

    if (error || !data) {
      return NextResponse.json({ error: 'Lien invalide ou expiré' }, { status: 404 })
    }

    return NextResponse.json({ inscription: stripLegacyInscriptionIdentity(data) })
  } catch (error) {
    console.error('Erreur API Évaluation GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la récupération du questionnaire' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { token } = await Promise.resolve(params)

    if (!token?.trim()) {
      return NextResponse.json({ error: 'Lien invalide ou expiré' }, { status: 404 })
    }

    const body = await request.json()
    const { reponses, evaluation, commentaire } = body

    let parsedReponses: QuestionnaireReponses
    let noteGlobale: number

    if (reponses && typeof reponses === 'object') {
      const validated = validateQuestionnaireReponses(reponses)
      if (!validated.ok) {
        return NextResponse.json({ error: validated.error }, { status: 400 })
      }
      parsedReponses = validated.reponses
      noteGlobale = validated.noteGlobale
    } else if (evaluation != null) {
      const legacyNote = parseInt(String(evaluation), 10)
      if (!Number.isFinite(legacyNote) || legacyNote < 1 || legacyNote > 10) {
        return NextResponse.json(
          { error: 'La note doit être entre 1 et 10' },
          { status: 400 }
        )
      }
      noteGlobale = legacyNote
      parsedReponses = {
        note_globale: legacyNote,
        commentaire_libre: commentaire?.trim() || null,
      }
    } else {
      return NextResponse.json({ error: 'Réponses du questionnaire requises' }, { status: 400 })
    }

    const commentaireLibre =
      typeof parsedReponses.points_ameliorer === 'string' && parsedReponses.points_ameliorer
        ? parsedReponses.points_ameliorer
        : typeof parsedReponses.commentaire_libre === 'string'
          ? parsedReponses.commentaire_libre
          : commentaire?.trim() || null

    const anonymous = await findAnonymousQuestionnaireByToken(token)
    if (anonymous) {
      if (anonymous.questionnaire_submitted_at) {
        return NextResponse.json(
          { error: 'Ce questionnaire a déjà été rempli. Merci pour votre retour.' },
          { status: 409 }
        )
      }

      try {
        const saved = await submitAnonymousQuestionnaire(token, {
          evaluation: noteGlobale,
          questionnaire_reponses: parsedReponses,
          commentaire: commentaireLibre,
        })
        return NextResponse.json({ inscription: toPublicQuestionnairePayload(saved) })
      } catch (err) {
        if (err instanceof Error && err.message === 'ALREADY_SUBMITTED') {
          return NextResponse.json(
            { error: 'Ce questionnaire a déjà été rempli. Merci pour votre retour.' },
            { status: 409 }
          )
        }
        throw err
      }
    }

    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('inscriptions')
      .select('id, questionnaire_submitted_at')
      .eq('token_evaluation', token.trim())
      .single()

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'Lien invalide ou expiré' }, { status: 404 })
    }

    if (existing.questionnaire_submitted_at) {
      return NextResponse.json(
        { error: 'Ce questionnaire a déjà été rempli. Merci pour votre retour.' },
        { status: 409 }
      )
    }

    const submittedAt = new Date().toISOString()

    const { data, error } = await supabaseAdmin
      .from('inscriptions')
      .update({
        evaluation: noteGlobale,
        commentaire: commentaireLibre,
        questionnaire_reponses: parsedReponses,
        questionnaire_submitted_at: submittedAt,
      })
      .eq('token_evaluation', token.trim())
      .select(`
        id,
        evaluation,
        commentaire,
        questionnaire_reponses,
        questionnaire_submitted_at,
        sessions (
          date,
          client,
          modules (titre, code)
        )
      `)
      .single()

    if (error) throw error

    return NextResponse.json({ inscription: stripLegacyInscriptionIdentity(data) })
  } catch (error) {
    console.error('Erreur API Évaluation POST:', error)
    return NextResponse.json(
      { error: 'Erreur lors de l\'enregistrement du questionnaire' },
      { status: 500 }
    )
  }
}
