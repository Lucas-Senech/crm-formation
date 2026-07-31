export interface EvaluationFilters {
  sessionId?: string
  moduleId?: string
  client?: string
  /** Date de session (YYYY-MM-DD) */
  sessionDateFrom?: string
  sessionDateTo?: string
  /** Date de réponse au questionnaire (YYYY-MM-DD) */
  submittedFrom?: string
  submittedTo?: string
}

export function parseEvaluationFilters(searchParams: URLSearchParams): EvaluationFilters {
  const sessionId =
    searchParams.get('session_id')?.trim() ||
    searchParams.get('session')?.trim() ||
    undefined

  const pick = (key: string) => {
    const value = searchParams.get(key)?.trim()
    return value || undefined
  }

  return {
    sessionId,
    moduleId: pick('module_id'),
    client: pick('client'),
    sessionDateFrom: pick('session_from'),
    sessionDateTo: pick('session_to'),
    submittedFrom: pick('submitted_from'),
    submittedTo: pick('submitted_to'),
  }
}

export function hasEvaluationFilters(filters: EvaluationFilters): boolean {
  return Boolean(
    filters.sessionId ||
      filters.moduleId ||
      filters.client ||
      filters.sessionDateFrom ||
      filters.sessionDateTo ||
      filters.submittedFrom ||
      filters.submittedTo
  )
}

export function buildEvaluationFiltersQueryString(filters: EvaluationFilters): string {
  const params = new URLSearchParams()
  if (filters.sessionId) params.set('session_id', filters.sessionId)
  if (filters.moduleId) params.set('module_id', filters.moduleId)
  if (filters.client) params.set('client', filters.client)
  if (filters.sessionDateFrom) params.set('session_from', filters.sessionDateFrom)
  if (filters.sessionDateTo) params.set('session_to', filters.sessionDateTo)
  if (filters.submittedFrom) params.set('submitted_from', filters.submittedFrom)
  if (filters.submittedTo) params.set('submitted_to', filters.submittedTo)
  return params.toString()
}

type EvaluableRow = {
  evaluation?: number | null
  questionnaire_submitted_at?: string | null
  sessions?: {
    id?: string
    date?: string
    client?: string
    module_id?: string
    modules?: { code?: string } | null
  } | null
}

/** Filtre côté client (même logique que l’API). */
export function matchesEvaluationFilters(row: EvaluableRow, filters: EvaluationFilters): boolean {
  const session = row.sessions
  if (!session) return false

  if (filters.sessionId && session.id !== filters.sessionId) return false

  if (filters.moduleId && session.module_id !== filters.moduleId) return false

  if (filters.client) {
    const client = (session.client ?? '').toLowerCase()
    if (!client.includes(filters.client.toLowerCase())) return false
  }

  if (filters.sessionDateFrom || filters.sessionDateTo) {
    if (!session.date) return false
    const sessionDay = session.date.slice(0, 10)
    if (filters.sessionDateFrom && sessionDay < filters.sessionDateFrom) return false
    if (filters.sessionDateTo && sessionDay > filters.sessionDateTo) return false
  }

  if (filters.submittedFrom || filters.submittedTo) {
    const submitted = row.questionnaire_submitted_at
    if (!submitted) return false
    const submittedDay = submitted.slice(0, 10)
    if (filters.submittedFrom && submittedDay < filters.submittedFrom) return false
    if (filters.submittedTo && submittedDay > filters.submittedTo) return false
  }

  return true
}

export function getCurrentYearRange(): { from: string; to: string } {
  const year = new Date().getFullYear()
  return { from: `${year}-01-01`, to: `${year}-12-31` }
}
