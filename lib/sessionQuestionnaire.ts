import { supabaseAdmin } from './supabase'
import { createEvaluationToken } from './evaluationToken'

export async function ensureSessionQuestionnaireToken(sessionId: string): Promise<string> {
  const { data: session, error } = await supabaseAdmin
    .from('sessions')
    .select('id, questionnaire_token')
    .eq('id', sessionId)
    .single()

  if (error || !session) {
    throw new Error('Session non trouvée')
  }

  if (session.questionnaire_token) {
    return session.questionnaire_token
  }

  const token = createEvaluationToken()
  const { data: updated, error: updateError } = await supabaseAdmin
    .from('sessions')
    .update({ questionnaire_token: token })
    .eq('id', sessionId)
    .is('questionnaire_token', null)
    .select('questionnaire_token')
    .maybeSingle()

  if (updateError) throw updateError

  if (updated?.questionnaire_token) {
    return updated.questionnaire_token
  }

  const { data: retry, error: retryError } = await supabaseAdmin
    .from('sessions')
    .select('questionnaire_token')
    .eq('id', sessionId)
    .single()

  if (retryError || !retry?.questionnaire_token) {
    throw retryError ?? new Error('Impossible de créer le token session')
  }

  return retry.questionnaire_token
}

/** Garantit un token_evaluation par inscription (lien individuel après sélection). */
export async function ensureInscriptionEvaluationTokens(sessionId: string): Promise<void> {
  const { data: inscriptions, error } = await supabaseAdmin
    .from('inscriptions')
    .select('id')
    .eq('session_id', sessionId)

  if (error) throw error

  for (const row of inscriptions ?? []) {
    await ensureInscriptionEvaluationToken(row.id)
  }
}

/**
 * Token individuel d’inscription — création atomique (safe si double appel / Strict Mode).
 */
export async function ensureInscriptionEvaluationToken(inscriptionId: string): Promise<string> {
  const { data, error } = await supabaseAdmin
    .from('inscriptions')
    .select('id, token_evaluation')
    .eq('id', inscriptionId)
    .single()

  if (error || !data) {
    throw new Error('Inscription non trouvée')
  }

  if (data.token_evaluation) {
    return data.token_evaluation
  }

  const token = createEvaluationToken()
  const { data: updated, error: updateError } = await supabaseAdmin
    .from('inscriptions')
    .update({ token_evaluation: token })
    .eq('id', inscriptionId)
    .is('token_evaluation', null)
    .select('token_evaluation')
    .maybeSingle()

  if (updateError) throw updateError

  if (updated?.token_evaluation) {
    return updated.token_evaluation
  }

  const { data: retry, error: retryError } = await supabaseAdmin
    .from('inscriptions')
    .select('token_evaluation')
    .eq('id', inscriptionId)
    .single()

  if (retryError) throw retryError
  if (!retry?.token_evaluation) {
    throw new Error('Impossible de créer le token questionnaire')
  }

  return retry.token_evaluation
}
