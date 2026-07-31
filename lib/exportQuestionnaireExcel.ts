import * as XLSX from 'xlsx'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import {
  FORMATION_QUESTIONNAIRE,
  formatQuestionnaireAnswerForExport,
  getQuestionExportHeader,
  type QuestionnaireReponses,
} from './formationQuestionnaire'

export interface QuestionnaireExportRow {
  id: string
  evaluation?: number | null
  commentaire?: string | null
  questionnaire_reponses?: QuestionnaireReponses | null
  questionnaire_submitted_at?: string | null
  updated_at?: string
  /** Numéro anonyme dans la session (1, 2, 3…) — rempli à l’export */
  respondentNumber?: number
  sessions?: {
    id?: string
    date?: string
    client?: string
    adresse?: string
    modules?: { code?: string; titre?: string } | null
  } | null
}

const SESSION_HEADERS = [
  'N° répondant',
  'Code formation',
  'Formation',
  'Date session',
  'Client',
  'Lieu',
] as const

function formatDate(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return format(d, 'dd/MM/yyyy HH:mm', { locale: fr })
}

function formatSessionDate(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return format(d, 'dd/MM/yyyy', { locale: fr })
}

function getReponseValue(
  row: QuestionnaireExportRow,
  questionId: string
): string | number | boolean | null | undefined {
  const reponses = (row.questionnaire_reponses ?? {}) as QuestionnaireReponses
  const value = reponses[questionId]
  if (value != null && value !== '') return value
  if (questionId === 'note_globale' && row.evaluation != null) return row.evaluation
  return value
}

function sortRows(rows: QuestionnaireExportRow[]): QuestionnaireExportRow[] {
  return [...rows].sort((a, b) => {
    const sessionA = a.sessions?.id ?? ''
    const sessionB = b.sessions?.id ?? ''
    if (sessionA !== sessionB) return sessionA.localeCompare(sessionB)
    const dateA = a.questionnaire_submitted_at ?? a.updated_at ?? ''
    const dateB = b.questionnaire_submitted_at ?? b.updated_at ?? ''
    return dateA.localeCompare(dateB)
  })
}

function assignRespondentNumbers(rows: QuestionnaireExportRow[]): QuestionnaireExportRow[] {
  const sorted = sortRows(rows)
  const counterBySession = new Map<string, number>()

  return sorted.map((row) => {
    const sessionId = row.sessions?.id ?? 'unknown'
    const next = (counterBySession.get(sessionId) ?? 0) + 1
    counterBySession.set(sessionId, next)
    return { ...row, respondentNumber: next }
  })
}

function applySheetLayout(
  worksheet: XLSX.WorkSheet,
  colWidths: number[],
  freezeHeader = true
) {
  worksheet['!cols'] = colWidths.map((wch) => ({ wch }))
  if (!worksheet['!ref']) return

  const range = XLSX.utils.decode_range(worksheet['!ref'])
  worksheet['!autofilter'] = {
    ref: XLSX.utils.encode_range({
      s: { r: range.s.r, c: range.s.c },
      e: { r: range.e.r, c: range.e.c },
    }),
  }

  if (freezeHeader) {
    worksheet['!freeze'] = { xSplit: 0, ySplit: 1, topLeftCell: 'A2', activePane: 'bottomLeft' }
  }
}

function buildDetailRow(row: QuestionnaireExportRow): (string | number)[] {
  const session = row.sessions
  const base: (string | number)[] = [
    row.respondentNumber ?? '',
    session?.modules?.code ?? '',
    session?.modules?.titre ?? '',
    formatSessionDate(session?.date),
    session?.client ?? '',
    session?.adresse ?? '',
    formatDate(row.questionnaire_submitted_at ?? row.updated_at),
  ]

  for (const question of FORMATION_QUESTIONNAIRE) {
    base.push(
      formatQuestionnaireAnswerForExport(question, getReponseValue(row, question.id))
    )
  }

  return base
}

function buildDetailSheet(rows: QuestionnaireExportRow[]): XLSX.WorkSheet {
  const numbered = assignRespondentNumbers(rows)
  const questionHeaders = FORMATION_QUESTIONNAIRE.map(getQuestionExportHeader)
  const headers = [...SESSION_HEADERS, 'Date réponse', ...questionHeaders]
  const data = numbered.map(buildDetailRow)
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...data])

  const colWidths = [
    12, 12, 36, 14, 24, 24, 18,
    ...FORMATION_QUESTIONNAIRE.map((q) => (q.type === 'text' ? 40 : q.type === 'rating' ? 14 : 22)),
  ]
  applySheetLayout(worksheet, colWidths)
  return worksheet
}

function buildCommentsSheet(rows: QuestionnaireExportRow[]): XLSX.WorkSheet {
  const numbered = assignRespondentNumbers(rows)
  const headers = [
    'N° répondant',
    'Code formation',
    'Date session',
    'Client',
    'Points forts',
    'Points à améliorer',
  ]

  const textQuestions = FORMATION_QUESTIONNAIRE.filter((q) => q.type === 'text')
  const pointsForts = textQuestions.find((q) => q.id === 'points_forts')
  const pointsAmeliorer = textQuestions.find((q) => q.id === 'points_ameliorer')

  const data = numbered.map((row) => {
    const reponses = (row.questionnaire_reponses ?? {}) as QuestionnaireReponses
    const forts = pointsForts
      ? formatQuestionnaireAnswerForExport(pointsForts, reponses.points_forts)
      : ''
    const ameliorer = pointsAmeliorer
      ? formatQuestionnaireAnswerForExport(pointsAmeliorer, reponses.points_ameliorer)
      : row.commentaire?.trim() ?? ''

    return [
      row.respondentNumber ?? '',
      row.sessions?.modules?.code ?? '',
      formatSessionDate(row.sessions?.date),
      row.sessions?.client ?? '',
      forts,
      ameliorer,
    ]
  })

  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...data])
  applySheetLayout(worksheet, [12, 12, 14, 24, 48, 48])
  return worksheet
}

function roundAverage(values: number[]): number | null {
  if (values.length === 0) return null
  const avg = values.reduce((sum, n) => sum + n, 0) / values.length
  return Math.round(avg * 100) / 100
}

function buildSummarySheet(rows: QuestionnaireExportRow[]): XLSX.WorkSheet {
  const uniqueSessions = new Set(rows.map((r) => r.sessions?.id).filter(Boolean))
  const singleSession = uniqueSessions.size === 1 ? rows[0]?.sessions : null

  const aoa: (string | number)[][] = [
    ['Synthèse — Questionnaires de satisfaction (anonymes)'],
    ['Export généré le', format(new Date(), 'dd/MM/yyyy à HH:mm', { locale: fr })],
    ['Nombre de réponses', rows.length],
  ]

  if (singleSession) {
    aoa.push(
      [],
      ['Session'],
      ['Code formation', singleSession.modules?.code ?? ''],
      ['Formation', singleSession.modules?.titre ?? ''],
      ['Date', formatSessionDate(singleSession.date)],
      ['Client', singleSession.client ?? ''],
      ['Lieu', singleSession.adresse ?? '']
    )
  } else if (uniqueSessions.size > 1) {
    aoa.push([], ['Sessions incluses', uniqueSessions.size])
  }

  aoa.push([], ['Notes (moyenne /5)', 'Moyenne', 'Réponses'])

  for (const question of FORMATION_QUESTIONNAIRE.filter((q) => q.type === 'rating')) {
    const values = rows
      .map((row) => {
        const raw = getReponseValue(row, question.id)
        return typeof raw === 'number' ? raw : null
      })
      .filter((v): v is number => v != null)

    const avg = roundAverage(values)
    aoa.push([question.label, avg ?? '—', values.length])
  }

  const yesNoQuestions = FORMATION_QUESTIONNAIRE.filter((q) => q.type === 'yesno')
  if (yesNoQuestions.length > 0) {
    aoa.push([], ['Questions Oui / Non', 'Résultat', 'Réponses'])
    for (const question of yesNoQuestions) {
      const answered = rows.filter((row) => {
        const v = getReponseValue(row, question.id)
        return v === true || v === false
      })
      const oui = answered.filter((row) => getReponseValue(row, question.id) === true).length
      const total = answered.length
      const pct = total > 0 ? Math.round((oui / total) * 100) : null
      aoa.push([
        question.label,
        total > 0 ? `${pct}% Oui (${oui}/${total})` : '—',
        total,
      ])
    }
  }

  const textQuestions = FORMATION_QUESTIONNAIRE.filter((q) => q.type === 'text')
  if (textQuestions.length > 0) {
    aoa.push([], ['Commentaires texte', 'Réponses renseignées', 'Sur total'])
    for (const question of textQuestions) {
      const filled = rows.filter((row) => {
        const v = getReponseValue(row, question.id)
        return typeof v === 'string' && v.trim().length > 0
      }).length
      aoa.push([question.label, filled, rows.length])
    }
  }

  const worksheet = XLSX.utils.aoa_to_sheet(aoa)
  worksheet['!cols'] = [{ wch: 42 }, { wch: 22 }, { wch: 14 }]
  return worksheet
}

function buildBySessionSheet(rows: QuestionnaireExportRow[]): XLSX.WorkSheet | null {
  const sessionIds = [...new Set(rows.map((r) => r.sessions?.id).filter(Boolean))]
  if (sessionIds.length <= 1) return null

  const ratingQuestions = FORMATION_QUESTIONNAIRE.filter((q) => q.type === 'rating')
  const headers = [
    'Code formation',
    'Formation',
    'Date session',
    'Client',
    'Réponses',
    ...ratingQuestions.map((q) => `Moy. ${q.label}`),
  ]

  const grouped = new Map<string, QuestionnaireExportRow[]>()
  for (const row of rows) {
    const id = row.sessions?.id
    if (!id) continue
    const list = grouped.get(id) ?? []
    list.push(row)
    grouped.set(id, list)
  }

  const data = [...grouped.values()]
    .sort((a, b) =>
      formatSessionDate(a[0]?.sessions?.date).localeCompare(
        formatSessionDate(b[0]?.sessions?.date),
        'fr'
      )
    )
    .map((sessionRows) => {
      const session = sessionRows[0]?.sessions
      const averages = ratingQuestions.map((question) => {
        const values = sessionRows
          .map((row) => {
            const raw = getReponseValue(row, question.id)
            return typeof raw === 'number' ? raw : null
          })
          .filter((v): v is number => v != null)
        return roundAverage(values) ?? '—'
      })

      return [
        session?.modules?.code ?? '',
        session?.modules?.titre ?? '',
        formatSessionDate(session?.date),
        session?.client ?? '',
        sessionRows.length,
        ...averages,
      ]
    })

  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...data])
  applySheetLayout(worksheet, [12, 36, 14, 24, 10, ...ratingQuestions.map(() => 12)], false)
  return worksheet
}

export function buildQuestionnaireExcelBuffer(rows: QuestionnaireExportRow[]): Buffer {
  const workbook = XLSX.utils.book_new()

  XLSX.utils.book_append_sheet(workbook, buildSummarySheet(rows), 'Synthèse')
  XLSX.utils.book_append_sheet(workbook, buildDetailSheet(rows), 'Réponses')

  const bySession = buildBySessionSheet(rows)
  if (bySession) {
    XLSX.utils.book_append_sheet(workbook, bySession, 'Par session')
  }

  XLSX.utils.book_append_sheet(workbook, buildCommentsSheet(rows), 'Commentaires')

  return Buffer.from(XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }))
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40)
}

export interface QuestionnaireExportFilenameOptions {
  sessionId?: string | null
  sessionDateFrom?: string
  sessionDateTo?: string
  client?: string
  moduleCode?: string
}

export function questionnaireExportFilename(
  options: QuestionnaireExportFilenameOptions = {},
  rows?: QuestionnaireExportRow[]
): string {
  const parts: string[] = ['retours-formation']

  if (options.sessionDateFrom || options.sessionDateTo) {
    parts.push(
      `${options.sessionDateFrom ?? 'debut'}_${options.sessionDateTo ?? 'fin'}`
    )
  }

  if (options.client) {
    parts.push(slugify(options.client))
  }

  const moduleCode =
    options.moduleCode ?? (rows?.length === 1 ? rows[0]?.sessions?.modules?.code : undefined)
  if (moduleCode) {
    parts.push(slugify(moduleCode))
  }

  if (options.sessionId && rows?.length) {
    const session = rows[0]?.sessions
    if (!options.client && session?.client) {
      parts.push(slugify(session.client))
    }
    if (!moduleCode && session?.modules?.code) {
      parts.push(slugify(session.modules.code))
    }
  }

  if (parts.length === 1) {
    parts.push(format(new Date(), 'yyyy-MM-dd_HHmm'))
  }

  return `${parts.join('_')}.xlsx`
}

/** Données fictives pour prévisualiser le format Excel en local. */
export function getSampleQuestionnaireExportRows(): QuestionnaireExportRow[] {
  const sessionBase = {
    id: 'sample-session-1',
    date: '2026-07-15T08:00:00.000Z',
    client: 'Entreprise Demo SA',
    adresse: '12 rue de la Formation, 75001 Paris',
    modules: { code: 'INC-001', titre: 'Initiation incendie — équipier' },
  }

  const makeRow = (
    id: string,
    respondentNumber: number,
    reponses: QuestionnaireReponses,
    submittedAt: string
  ): QuestionnaireExportRow => ({
    id,
    respondentNumber,
    evaluation: typeof reponses.note_globale === 'number' ? reponses.note_globale : null,
    questionnaire_reponses: reponses,
    questionnaire_submitted_at: submittedAt,
    sessions: sessionBase,
  })

  return [
    makeRow(
      '1',
      1,
      {
        note_globale: 5,
        contenu: 4,
        Equilibre: 5,
        documentation: 4,
        conditions: 5,
        méthodes: 4,
        animation: 5,
        'vos attentes': true,
        points_forts: 'Formateur très pédagogue, exercices pratiques concrets.',
        points_ameliorer: 'Prévoir plus de temps sur les extincteurs.',
      },
      '2026-07-15T16:30:00.000Z'
    ),
    makeRow(
      '2',
      2,
      {
        note_globale: 4,
        contenu: 4,
        Equilibre: 4,
        documentation: 3,
        conditions: 4,
        méthodes: 4,
        animation: 4,
        'vos attentes': true,
        points_forts: 'Bonne organisation, supports clairs.',
        points_ameliorer: '',
      },
      '2026-07-15T16:45:00.000Z'
    ),
    makeRow(
      '3',
      3,
      {
        note_globale: 3,
        contenu: 3,
        Equilibre: 3,
        documentation: 3,
        conditions: 2,
        méthodes: 3,
        animation: 4,
        'vos attentes': false,
        points_forts: 'Animation dynamique.',
        points_ameliorer: 'Salle un peu exiguë, climatisation insuffisante.',
      },
      '2026-07-15T17:00:00.000Z'
    ),
  ]
}
