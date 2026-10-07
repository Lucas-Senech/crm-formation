import { supabaseAdmin } from './supabase'
import { createEvaluationToken } from './evaluationToken'
import { clampSessionPlaces } from './sessionConstants'
import { createAnonymousQuestionnaireDraft } from './questionnaireAnonyme'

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

const ELIGIBLE_INSCRIPTION_STATUTS = ['inscrit', 'confirme'] as const
const STALE_ANONYMOUS_DRAFT_MS = 2 * 60 * 60 * 1000

function isMissingAnonymousTable(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const row = error as { code?: string; message?: string }
  const message = row.message ?? ''
  return (
    row.code === '42P01' ||
    row.code === 'PGRST205' ||
    message.includes('questionnaire_reponses_anonymes')
  )
}

/** Libère les questionnaires anonymes ouverts puis abandonnés (sinon ils bloquent une place). */
async function purgeStaleAnonymousDrafts(sessionId: string): Promise<void> {
  const cutoff = new Date(Date.now() - STALE_ANONYMOUS_DRAFT_MS).toISOString()
  const { error } = await supabaseAdmin
    .from('questionnaire_reponses_anonymes')
    .delete()
    .eq('session_id', sessionId)
    .is('questionnaire_submitted_at', null)
    .lt('created_at', cutoff)

  if (error && !isMissingAnonymousTable(error)) throw error
}

export interface SessionQuestionnaireStats {
  /** Capacité questionnaire (= places_max de la session) */
  questionnaireCapacity: number
  /** Alias conservé pour l’API publique (même valeur que questionnaireCapacity) */
  inscriptionsCount: number
  responseCount: number
  spotsRemaining: number
}

async function getSessionQuestionnaireCapacity(sessionId: string): Promise<number> {
  const { data, error } = await supabaseAdmin
    .from('sessions')
    .select('places_max')
    .eq('id', sessionId)
    .single()

  if (error || !data) {
    throw new Error('Session non trouvée')
  }

  return clampSessionPlaces(data.places_max)
}

/** Compte les réponses vs capacité (places_max), inscriptions ou anonymes. */
export async function getSessionQuestionnaireStats(
  sessionId: string
): Promise<SessionQuestionnaireStats> {
  const capacity = await getSessionQuestionnaireCapacity(sessionId)
  await purgeStaleAnonymousDrafts(sessionId)

  const { data: inscriptions, error: inscError } = await supabaseAdmin
    .from('inscriptions')
    .select('id, questionnaire_submitted_at, questionnaire_started_at')
    .eq('session_id', sessionId)
    .in('statut', [...ELIGIBLE_INSCRIPTION_STATUTS])

  if (inscError) throw inscError

  const inscriptionRows = inscriptions ?? []
  const inscriptionSubmitted = inscriptionRows.filter((row) => row.questionnaire_submitted_at).length
  const inscriptionUsed = inscriptionRows.filter(
    (row) => row.questionnaire_submitted_at || row.questionnaire_started_at
  ).length

  let anonymousRows = 0
  let anonymousSubmittedCount = 0

  const { count: anonymousTotal, error: anonTotalError } = await supabaseAdmin
    .from('questionnaire_reponses_anonymes')
    .select('id', { count: 'exact', head: true })
    .eq('session_id', sessionId)

  if (anonTotalError && !isMissingAnonymousTable(anonTotalError)) throw anonTotalError

  const { count: anonymousSubmitted, error: anonSubmittedError } = await supabaseAdmin
    .from('questionnaire_reponses_anonymes')
    .select('id', { count: 'exact', head: true })
    .eq('session_id', sessionId)
    .not('questionnaire_submitted_at', 'is', null)

  if (anonSubmittedError && !isMissingAnonymousTable(anonSubmittedError)) throw anonSubmittedError

  if (!anonTotalError && !anonSubmittedError) {
    anonymousRows = anonymousTotal ?? 0
    anonymousSubmittedCount = anonymousSubmitted ?? 0
  }

  const responseCount = inscriptionSubmitted + anonymousSubmittedCount
  const usedSlots = inscriptionUsed + anonymousRows
  const spotsRemaining = Math.max(0, capacity - usedSlots)

  return {
    questionnaireCapacity: capacity,
    inscriptionsCount: capacity,
    responseCount,
    spotsRemaining,
  }
}

/**
 * Réserve un créneau questionnaire (inscription éligible si possible, sinon réponse anonyme).
 * Capacité totale = places_max de la session.
 */
export async function allocateQuestionnaireTokenForSession(sessionId: string): Promise<string> {
  const stats = await getSessionQuestionnaireStats(sessionId)
  if (stats.spotsRemaining <= 0) {
    throw new Error('SESSION_FULL')
  }

  const { data, error } = await supabaseAdmin
    .from('inscriptions')
    .select('id, questionnaire_submitted_at, questionnaire_started_at, token_evaluation')
    .eq('session_id', sessionId)
    .in('statut', [...ELIGIBLE_INSCRIPTION_STATUTS])
    .order('date_inscription', { ascending: true })

  if (error) throw error

  const rows = data ?? []

  const fresh = rows.find(
    (row) => !row.questionnaire_submitted_at && !row.questionnaire_started_at
  )

  if (fresh) {
    const startedAt = new Date().toISOString()
    const { error: startError } = await supabaseAdmin
      .from('inscriptions')
      .update({ questionnaire_started_at: startedAt })
      .eq('id', fresh.id)
      .is('questionnaire_started_at', null)
      .is('questionnaire_submitted_at', null)

    if (startError) throw startError
    return ensureInscriptionEvaluationToken(fresh.id)
  }

  const resume = rows.find((row) => !row.questionnaire_submitted_at)
  if (resume) {
    return ensureInscriptionEvaluationToken(resume.id)
  }

  return createAnonymousQuestionnaireDraft(sessionId)
}
