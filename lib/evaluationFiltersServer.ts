import { supabaseAdmin } from '@/lib/supabase'
import type { QuestionnaireExportRow } from '@/lib/exportQuestionnaireExcel'
import type { EvaluationFilters } from '@/lib/evaluationFilters'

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
    ),
    formateurs (
      nom,
      prenom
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

function mapInscriptionRow(row: Record<string, unknown>): QuestionnaireExportRow {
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

  let query = supabaseAdmin
    .from('inscriptions')
    .select(EVALUATION_SELECT)
    .in('statut', ['inscrit', 'confirme'])
    .not('questionnaire_submitted_at', 'is', null)
    .order('questionnaire_submitted_at', { ascending: false, nullsFirst: false })

  if (sessionIds !== null) {
    query = query.in('session_id', sessionIds)
  }

  if (filters.submittedFrom) {
    query = query.gte('questionnaire_submitted_at', dayStartIso(filters.submittedFrom))
  }
  if (filters.submittedTo) {
    query = query.lte('questionnaire_submitted_at', dayEndIso(filters.submittedTo))
  }

  const { data, error } = await query
  if (error) throw error

  return (data ?? []).map((row) => mapInscriptionRow(row as Record<string, unknown>))
}

export async function countQuestionnaireResponsesForSession(sessionId: string): Promise<number> {
  const { getSessionQuestionnaireStats } = await import('./sessionQuestionnaire')
  const stats = await getSessionQuestionnaireStats(sessionId)
  return stats.responseCount
}
