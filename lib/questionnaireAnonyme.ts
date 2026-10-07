import { supabaseAdmin } from '@/lib/supabase'
import { createEvaluationToken } from '@/lib/evaluationToken'
import type { QuestionnaireReponses } from '@/lib/formationQuestionnaire'

export const ANONYMOUS_QUESTIONNAIRE_SELECT = `
  id,
  session_id,
  token,
  evaluation,
  questionnaire_reponses,
  questionnaire_submitted_at,
  created_at,
  sessions (
    id,
    date,
    client,
    adresse,
    module_id,
    modules (
      code,
      titre
    ),
    formateurs (
      nom,
      prenom
    )
  )
`

export type AnonymousQuestionnaireRow = {
  id: string
  session_id: string
  token: string
  evaluation?: number | null
  questionnaire_reponses?: QuestionnaireReponses | null
  questionnaire_submitted_at?: string | null
  created_at?: string
  sessions?: {
    id?: string
    date?: string
    client?: string
    adresse?: string
    module_id?: string
    modules?: { code?: string; titre?: string } | null
    formateurs?: { nom?: string; prenom?: string } | { nom?: string; prenom?: string }[] | null
  } | null
}

export async function createAnonymousQuestionnaireDraft(
  sessionId: string
): Promise<string> {
  const token = createEvaluationToken()
  const { error } = await supabaseAdmin.from('questionnaire_reponses_anonymes').insert({
    session_id: sessionId,
    token,
    questionnaire_submitted_at: null,
  })

  if (error) throw error
  return token
}

export async function findAnonymousQuestionnaireByToken(
  token: string
): Promise<AnonymousQuestionnaireRow | null> {
  const { data, error } = await supabaseAdmin
    .from('questionnaire_reponses_anonymes')
    .select(ANONYMOUS_QUESTIONNAIRE_SELECT)
    .eq('token', token.trim())
    .maybeSingle()

  if (error) throw error
  return (data as AnonymousQuestionnaireRow | null) ?? null
}

export async function countSubmittedAnonymousForSession(sessionId: string): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from('questionnaire_reponses_anonymes')
    .select('id', { count: 'exact', head: true })
    .eq('session_id', sessionId)
    .not('questionnaire_submitted_at', 'is', null)

  if (error) throw error
  return count ?? 0
}

export async function submitAnonymousQuestionnaire(
  token: string,
  payload: {
    evaluation: number
    questionnaire_reponses: QuestionnaireReponses
    commentaire?: string | null
  }
): Promise<AnonymousQuestionnaireRow> {
  const submittedAt = new Date().toISOString()

  const { data, error } = await supabaseAdmin
    .from('questionnaire_reponses_anonymes')
    .update({
      evaluation: payload.evaluation,
      questionnaire_reponses: payload.questionnaire_reponses,
      questionnaire_submitted_at: submittedAt,
    })
    .eq('token', token.trim())
    .is('questionnaire_submitted_at', null)
    .select(ANONYMOUS_QUESTIONNAIRE_SELECT)
    .maybeSingle()

  if (error) throw error
  if (!data) {
    const existing = await findAnonymousQuestionnaireByToken(token)
    if (existing?.questionnaire_submitted_at) {
      throw new Error('ALREADY_SUBMITTED')
    }
    throw new Error('NOT_FOUND')
  }

  return data as AnonymousQuestionnaireRow
}

/** Format API compatible avec le formulaire existant (sans identité stagiaire). */
export function toPublicQuestionnairePayload(row: AnonymousQuestionnaireRow) {
  const session = Array.isArray(row.sessions) ? row.sessions[0] : row.sessions
  return {
    id: row.id,
    evaluation: row.evaluation,
    questionnaire_reponses: row.questionnaire_reponses,
    questionnaire_submitted_at: row.questionnaire_submitted_at,
    sessions: session
      ? {
          date: session.date,
          client: session.client,
          modules: session.modules,
        }
      : undefined,
  }
}
