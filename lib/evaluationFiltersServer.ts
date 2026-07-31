import { supabaseAdmin } from '@/lib/supabase'
import type { QuestionnaireExportRow } from '@/lib/exportQuestionnaireExcel'
import type { EvaluationFilters } from '@/lib/evaluationFilters'
import { ANONYMOUS_QUESTIONNAIRE_SELECT, type AnonymousQuestionnaireRow } from '@/lib/questionnaireAnonyme'

export const EVALUATION_SELECT = `
  id,
  evaluation,
  commentaire,
  questionnaire_reponses,
  questionnaire_submitted_at,
  updated_at,
  sessions (
    id,
    date,
    client,
    adresse,
    module_id,
    modules (
      code,
      titre
    )
  )
`

function escapeIlike(value: string): string {
  return value.replace(/[%_\\]/g, '\\$&')
}

function dayStartIso(date: string): string {
  return `${date}T00:00:00.000Z`
}

function dayEndIso(date: string): string {
  return `${date}T23:59:59.999Z`
}

async function resolveSessionIds(filters: EvaluationFilters): Promise<string[] | null> {
  if (filters.sessionId) return [filters.sessionId]

  const hasSessionScope =
    filters.client ||
    filters.moduleId ||
    filters.sessionDateFrom ||
    filters.sessionDateTo

  if (!hasSessionScope) return null

  let query = supabaseAdmin.from('sessions').select('id')

  if (filters.client) {
    query = query.ilike('client', `%${escapeIlike(filters.client)}%`)
  }
  if (filters.moduleId) {
    query = query.eq('module_id', filters.moduleId)
  }
  if (filters.sessionDateFrom) {
    query = query.gte('date', dayStartIso(filters.sessionDateFrom))
  }
  if (filters.sessionDateTo) {
    query = query.lte('date', dayEndIso(filters.sessionDateTo))
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []).map((row) => row.id as string)
}

function mapAnonymousRow(row: AnonymousQuestionnaireRow): QuestionnaireExportRow {
  const session = Array.isArray(row.sessions) ? row.sessions[0] : row.sessions
  return {
    id: row.id,
    evaluation: row.evaluation,
    questionnaire_reponses: row.questionnaire_reponses,
    questionnaire_submitted_at: row.questionnaire_submitted_at,
    updated_at: row.questionnaire_submitted_at ?? row.created_at,
    sessions: session ?? null,
  }
}

function mapLegacyInscriptionRow(row: Record<string, unknown>): QuestionnaireExportRow {
  const sessions = row.sessions as QuestionnaireExportRow['sessions']
  return {
    id: String(row.id),
    evaluation: row.evaluation as number | null | undefined,
    commentaire: row.commentaire as string | null | undefined,
    questionnaire_reponses: row.questionnaire_reponses as QuestionnaireExportRow['questionnaire_reponses'],
    questionnaire_submitted_at: row.questionnaire_submitted_at as string | null | undefined,
    updated_at: (row.updated_at as string | undefined) ?? (row.questionnaire_submitted_at as string | undefined),
    sessions,
  }
}

export async function fetchFilteredEvaluationRows(
  filters: EvaluationFilters
): Promise<QuestionnaireExportRow[]> {
  const sessionIds = await resolveSessionIds(filters)

  if (sessionIds !== null && sessionIds.length === 0) {
    return []
  }

  let anonymousQuery = supabaseAdmin
    .from('questionnaire_reponses_anonymes')
    .select(ANONYMOUS_QUESTIONNAIRE_SELECT)
    .not('questionnaire_submitted_at', 'is', null)
    .order('questionnaire_submitted_at', { ascending: false })

  if (sessionIds !== null) {
    anonymousQuery = anonymousQuery.in('session_id', sessionIds)
  }
  if (filters.submittedFrom) {
    anonymousQuery = anonymousQuery.gte(
      'questionnaire_submitted_at',
      dayStartIso(filters.submittedFrom)
    )
  }
  if (filters.submittedTo) {
    anonymousQuery = anonymousQuery.lte(
      'questionnaire_submitted_at',
      dayEndIso(filters.submittedTo)
    )
  }

  let legacyQuery = supabaseAdmin
    .from('inscriptions')
    .select(EVALUATION_SELECT)
    .or('questionnaire_submitted_at.not.is.null,evaluation.not.is.null')
    .order('questionnaire_submitted_at', { ascending: false, nullsFirst: false })

  if (sessionIds !== null) {
    legacyQuery = legacyQuery.in('session_id', sessionIds)
  }
  if (filters.submittedFrom) {
    legacyQuery = legacyQuery.gte('questionnaire_submitted_at', dayStartIso(filters.submittedFrom))
  }
  if (filters.submittedTo) {
    legacyQuery = legacyQuery.lte('questionnaire_submitted_at', dayEndIso(filters.submittedTo))
  }

  const [anonymousRes, legacyRes] = await Promise.all([anonymousQuery, legacyQuery])

  if (anonymousRes.error) throw anonymousRes.error
  if (legacyRes.error) throw legacyRes.error

  const anonymousRows = (anonymousRes.data ?? []).map((row) =>
    mapAnonymousRow(row as AnonymousQuestionnaireRow)
  )
  const legacyRows = (legacyRes.data ?? []).map((row) =>
    mapLegacyInscriptionRow(row as Record<string, unknown>)
  )

  const merged = [...anonymousRows, ...legacyRows]
  merged.sort((a, b) => {
    const dateA = a.questionnaire_submitted_at ?? a.updated_at ?? ''
    const dateB = b.questionnaire_submitted_at ?? b.updated_at ?? ''
    return dateB.localeCompare(dateA)
  })

  return merged
}

export async function countQuestionnaireResponsesForSession(sessionId: string): Promise<number> {
  const [anonymousRes, legacyRes] = await Promise.all([
    supabaseAdmin
      .from('questionnaire_reponses_anonymes')
      .select('id', { count: 'exact', head: true })
      .eq('session_id', sessionId)
      .not('questionnaire_submitted_at', 'is', null),
    supabaseAdmin
      .from('inscriptions')
      .select('id', { count: 'exact', head: true })
      .eq('session_id', sessionId)
      .not('questionnaire_submitted_at', 'is', null),
  ])

  if (anonymousRes.error) throw anonymousRes.error
  if (legacyRes.error) throw legacyRes.error

  return (anonymousRes.count ?? 0) + (legacyRes.count ?? 0)
}
