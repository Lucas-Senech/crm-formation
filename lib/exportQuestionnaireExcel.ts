import ExcelJS from 'exceljs'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import fs from 'fs'
import path from 'path'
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
  respondentNumber?: number
  sessions?: {
    id?: string
    date?: string
    client?: string
    adresse?: string
    modules?: { code?: string; titre?: string } | null
    formateurs?: { nom?: string; prenom?: string } | { nom?: string; prenom?: string }[] | null
  } | null
}

const SESSION_HEADERS = [
  'N° répondant',
  'Code formation',
  'Formation',
  'Date session',
  'Client',
  'Lieu',
  'Formateur',
] as const

const BRAND_RED = 'FFE52722'
const BRAND_RED_DARK = 'FFC41E1A'
const HEADER_FONT: Partial<ExcelJS.Font> = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 }
const HEADER_FILL: ExcelJS.FillPattern = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: BRAND_RED },
}
const TITLE_FONT: Partial<ExcelJS.Font> = { bold: true, size: 16, color: { argb: BRAND_RED } }
const SUBTITLE_FONT: Partial<ExcelJS.Font> = { bold: true, size: 12, color: { argb: 'FF374151' } }

let logoBufferPromise: Promise<Buffer | null> | null = null

async function loadLogoBuffer(): Promise<Buffer | null> {
  if (!logoBufferPromise) {
    logoBufferPromise = (async () => {
      try {
        const pngPath = path.join(process.cwd(), 'public', 'logo-ringenwald.png')
        if (fs.existsSync(pngPath)) {
          return fs.readFileSync(pngPath)
        }
        return null
      } catch {
        return null
      }
    })()
  }
  return logoBufferPromise
}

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

function unwrapFormateur(
  formateurs: QuestionnaireExportRow['sessions'] extends infer S
    ? S extends { formateurs?: infer F }
      ? F
      : never
    : never
): { nom?: string; prenom?: string } | null {
  if (!formateurs) return null
  if (Array.isArray(formateurs)) return formateurs[0] ?? null
  return formateurs
}

function formatFormateur(session: QuestionnaireExportRow['sessions']): string {
  const f = unwrapFormateur(session?.formateurs ?? null)
  if (!f) return '—'
  const name = [f.prenom, f.nom].filter(Boolean).join(' ').trim()
  return name || '—'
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

function roundAverage(values: number[]): number | null {
  if (values.length === 0) return null
  const avg = values.reduce((sum, n) => sum + n, 0) / values.length
  return Math.round(avg * 100) / 100
}

function ratingValues(rows: QuestionnaireExportRow[], questionId: string): number[] {
  return rows
    .map((row) => {
      const raw = getReponseValue(row, questionId)
      return typeof raw === 'number' ? raw : null
    })
    .filter((v): v is number => v != null)
}

function styleHeaderRow(row: ExcelJS.Row) {
  row.eachCell((cell) => {
    cell.font = HEADER_FONT
    cell.fill = HEADER_FILL
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = {
      top: { style: 'thin', color: { argb: BRAND_RED_DARK } },
      bottom: { style: 'thin', color: { argb: BRAND_RED_DARK } },
      left: { style: 'thin', color: { argb: BRAND_RED_DARK } },
      right: { style: 'thin', color: { argb: BRAND_RED_DARK } },
    }
  })
  row.height = 22
}

async function addLogoToSheet(
  workbook: ExcelJS.Workbook,
  worksheet: ExcelJS.Worksheet,
  logoBuffer: Buffer | null
) {
  if (!logoBuffer) return
  const imageId = workbook.addImage({
    buffer: logoBuffer as unknown as ExcelJS.Buffer,
    extension: 'png',
  })
  worksheet.addImage(imageId, {
    tl: { col: 0.2, row: 0.15 },
    ext: { width: 130, height: 110 },
  })
}

function applyTableLayout(worksheet: ExcelJS.Worksheet, headerRowNumber: number, colCount: number) {
  worksheet.views = [{ state: 'frozen', ySplit: headerRowNumber, activeCell: `A${headerRowNumber + 1}` }]
  const lastCol = String.fromCharCode(64 + Math.min(colCount, 26))
  worksheet.autoFilter = {
    from: { row: headerRowNumber, column: 1 },
    to: { row: headerRowNumber, column: colCount },
  }
  worksheet.getColumn(1).width = 12
}

function scoreColor(avg: number): string {
  if (avg >= 4) return 'FF16A34A'
  if (avg >= 3) return 'FFF59E0B'
  return 'FFDC2626'
}

async function buildSummarySheet(
  workbook: ExcelJS.Workbook,
  rows: QuestionnaireExportRow[],
  logoBuffer: Buffer | null
): Promise<ExcelJS.Worksheet> {
  const sheet = workbook.addWorksheet('Synthèse', {
    views: [{ showGridLines: false }],
  })
  sheet.properties.defaultColWidth = 22

  await addLogoToSheet(workbook, sheet, logoBuffer)

  sheet.mergeCells('C2:F2')
  const titleCell = sheet.getCell('C2')
  titleCell.value = 'Questionnaires de satisfaction'
  titleCell.font = TITLE_FONT
  titleCell.alignment = { vertical: 'middle' }

  sheet.mergeCells('C3:F3')
  sheet.getCell('C3').value = 'Retours anonymes — Ringenwald'
  sheet.getCell('C3').font = { size: 11, color: { argb: 'FF6B7280' } }

  let row = 5
  sheet.getCell(`A${row}`).value = 'Export généré le'
  sheet.getCell(`B${row}`).value = format(new Date(), 'dd/MM/yyyy à HH:mm', { locale: fr })
  row++
  sheet.getCell(`A${row}`).value = 'Nombre de réponses'
  sheet.getCell(`B${row}`).value = rows.length
  row += 2

  const uniqueSessions = new Set(rows.map((r) => r.sessions?.id).filter(Boolean))
  const singleSession = uniqueSessions.size === 1 ? rows[0]?.sessions : null

  if (singleSession) {
    sheet.getCell(`A${row}`).value = 'Session'
    sheet.getCell(`A${row}`).font = SUBTITLE_FONT
    row++

    const info: [string, string][] = [
      ['Code formation', singleSession.modules?.code ?? '—'],
      ['Formation', singleSession.modules?.titre ?? '—'],
      ['Date', formatSessionDate(singleSession.date)],
      ['Client', singleSession.client ?? '—'],
      ['Lieu', singleSession.adresse ?? '—'],
      ['Formateur', formatFormateur(singleSession)],
    ]
    for (const [label, value] of info) {
      sheet.getCell(`A${row}`).value = label
      sheet.getCell(`A${row}`).font = { bold: true }
      sheet.getCell(`B${row}`).value = value
      row++
    }
    row++
  } else if (uniqueSessions.size > 1) {
    sheet.getCell(`A${row}`).value = 'Sessions incluses'
    sheet.getCell(`B${row}`).value = uniqueSessions.size
    row += 2
  }

  sheet.getCell(`A${row}`).value = 'Notes moyennes (/5)'
  sheet.getCell(`A${row}`).font = SUBTITLE_FONT
  row++

  const tableHeader = sheet.getRow(row)
  tableHeader.values = ['Critère', 'Moyenne', 'Réponses']
  styleHeaderRow(tableHeader)
  row++

  const ratingQuestions = FORMATION_QUESTIONNAIRE.filter((q) => q.type === 'rating')
  for (const question of ratingQuestions) {
    const values = ratingValues(rows, question.id)
    const avg = roundAverage(values)
    const dataRow = sheet.getRow(row)
    dataRow.values = [question.label, avg ?? '—', values.length]
    if (avg != null) {
      const avgCell = dataRow.getCell(2)
      avgCell.numFmt = '0.00'
      avgCell.font = { bold: true, color: { argb: scoreColor(avg) } }
    }
    row++
  }

  const yesNoQuestions = FORMATION_QUESTIONNAIRE.filter((q) => q.type === 'yesno')
  if (yesNoQuestions.length > 0) {
    row++
    sheet.getCell(`A${row}`).value = 'Questions Oui / Non'
    sheet.getCell(`A${row}`).font = SUBTITLE_FONT
    row++
    const ynHeader = sheet.getRow(row)
    ynHeader.values = ['Question', 'Résultat', 'Réponses']
    styleHeaderRow(ynHeader)
    row++

    for (const question of yesNoQuestions) {
      const answered = rows.filter((r) => {
        const v = getReponseValue(r, question.id)
        return v === true || v === false
      })
      const oui = answered.filter((r) => getReponseValue(r, question.id) === true).length
      const total = answered.length
      const pct = total > 0 ? Math.round((oui / total) * 100) : null
      sheet.getRow(row).values = [
        question.label,
        total > 0 ? `${pct}% Oui (${oui}/${total})` : '—',
        total,
      ]
      row++
    }
  }

  sheet.getColumn(1).width = 38
  sheet.getColumn(2).width = 24
  sheet.getColumn(3).width = 14
  return sheet
}

async function buildChartsSheet(
  workbook: ExcelJS.Workbook,
  rows: QuestionnaireExportRow[],
  logoBuffer: Buffer | null
): Promise<ExcelJS.Worksheet> {
  const sheet = workbook.addWorksheet('Graphiques', {
    views: [{ showGridLines: false }],
  })

  await addLogoToSheet(workbook, sheet, logoBuffer)

  sheet.mergeCells('C2:H2')
  sheet.getCell('C2').value = 'Visualisation des résultats'
  sheet.getCell('C2').font = TITLE_FONT

  const singleSession = rows[0]?.sessions
  if (singleSession && new Set(rows.map((r) => r.sessions?.id)).size === 1) {
    sheet.mergeCells('C3:H3')
    sheet.getCell('C3').value = `${singleSession.modules?.code ?? ''} — ${singleSession.client ?? ''} — Formateur : ${formatFormateur(singleSession)}`
    sheet.getCell('C3').font = { size: 10, color: { argb: 'FF6B7280' } }
  }

  let row = 6
  sheet.getCell(`A${row}`).value = 'Moyennes par critère (/5)'
  sheet.getCell(`A${row}`).font = SUBTITLE_FONT
  row++

  const chartHeader = sheet.getRow(row)
  chartHeader.values = ['Critère', 'Moy.', 'Barre (sur 5)']
  styleHeaderRow(chartHeader)
  row++

  const ratingQuestions = FORMATION_QUESTIONNAIRE.filter((q) => q.type === 'rating')
  for (const question of ratingQuestions) {
    const values = ratingValues(rows, question.id)
    const avg = roundAverage(values) ?? 0
    const dataRow = sheet.getRow(row)
    dataRow.getCell(1).value = question.label
    const avgCell = dataRow.getCell(2)
    avgCell.value = avg
    avgCell.numFmt = '0.00'
    avgCell.font = { bold: true, color: { argb: scoreColor(avg) } }
    const barCell = dataRow.getCell(3)
    barCell.value = { formula: `REPT("█",MAX(1,ROUND(B${row}*5,0)))` }
    barCell.font = { color: { argb: scoreColor(avg) }, size: 12 }
    row++
  }

  row += 2
  sheet.getCell(`A${row}`).value = 'Répartition des notes globales'
  sheet.getCell(`A${row}`).font = SUBTITLE_FONT
  row++

  const distHeader = sheet.getRow(row)
  distHeader.values = ['Note', 'Nombre', 'Graphique']
  styleHeaderRow(distHeader)
  row++

  const noteGlobaleValues = ratingValues(rows, 'note_globale')
  const distCounts = [5, 4, 3, 2, 1].map((note) => ({
    note,
    count: noteGlobaleValues.filter((v) => v === note).length,
  }))

  for (const { note, count } of distCounts) {
    const dataRow = sheet.getRow(row)
    dataRow.getCell(1).value = note
    dataRow.getCell(1).alignment = { horizontal: 'center' }
    dataRow.getCell(1).font = { bold: true }
    dataRow.getCell(2).value = count
    dataRow.getCell(3).value = { formula: `REPT("█",B${row})` }
    const colors = ['FFDC2626', 'FFF97316', 'FFF59E0B', 'FF84CC16', 'FF16A34A']
    dataRow.getCell(3).font = { color: { argb: colors[note - 1] }, size: 12 }
    row++
  }

  row += 2
  sheet.getCell(`A${row}`).value = 'Recommandation & attentes (% Oui)'
  sheet.getCell(`A${row}`).font = SUBTITLE_FONT
  row++

  const yesNoHeader = sheet.getRow(row)
  yesNoHeader.values = ['Question', '% Oui', 'Barre']
  styleHeaderRow(yesNoHeader)
  row++

  for (const question of FORMATION_QUESTIONNAIRE.filter((q) => q.type === 'yesno')) {
    const answered = rows.filter((r) => {
      const v = getReponseValue(r, question.id)
      return v === true || v === false
    })
    const oui = answered.filter((r) => getReponseValue(r, question.id) === true).length
    const total = answered.length
    const pct = total > 0 ? Math.round((oui / total) * 100) : 0
    const dataRow = sheet.getRow(row)
    dataRow.getCell(1).value = question.label
    dataRow.getCell(2).value = total > 0 ? pct / 100 : 0
    dataRow.getCell(2).numFmt = '0%'
    dataRow.getCell(3).value = { formula: `REPT("█",ROUND(B${row}*20,0))` }
    dataRow.getCell(3).font = { color: { argb: 'FF16A34A' }, size: 12 }
    row++
  }

  sheet.getColumn(1).width = 42
  sheet.getColumn(2).width = 10
  sheet.getColumn(3).width = 36

  return sheet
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
    formatFormateur(session),
    formatDate(row.questionnaire_submitted_at ?? row.updated_at),
  ]

  for (const question of FORMATION_QUESTIONNAIRE) {
    base.push(formatQuestionnaireAnswerForExport(question, getReponseValue(row, question.id)))
  }

  return base
}

async function appendDetailSheet(workbook: ExcelJS.Workbook, rows: QuestionnaireExportRow[]) {
  const numbered = assignRespondentNumbers(rows)
  const questionHeaders = FORMATION_QUESTIONNAIRE.map(getQuestionExportHeader)
  const headers = [...SESSION_HEADERS, 'Date réponse', ...questionHeaders]

  const sheet = workbook.addWorksheet('Réponses')
  const headerRow = sheet.addRow(headers)
  styleHeaderRow(headerRow)

  for (const row of numbered) {
    sheet.addRow(buildDetailRow(row))
  }

  const colWidths = [
    12, 12, 36, 14, 24, 24, 22, 18,
    ...FORMATION_QUESTIONNAIRE.map((q) => (q.type === 'text' ? 40 : q.type === 'rating' ? 14 : 22)),
  ]
  colWidths.forEach((w, i) => {
    sheet.getColumn(i + 1).width = w
  })

  applyTableLayout(sheet, 1, headers.length)
}

async function appendCommentsSheet(workbook: ExcelJS.Workbook, rows: QuestionnaireExportRow[]) {
  const numbered = assignRespondentNumbers(rows)
  const headers = [
    'N° répondant',
    'Code formation',
    'Date session',
    'Client',
    'Formateur',
    'Points forts',
    'Points à améliorer',
  ]

  const textQuestions = FORMATION_QUESTIONNAIRE.filter((q) => q.type === 'text')
  const pointsForts = textQuestions.find((q) => q.id === 'points_forts')
  const pointsAmeliorer = textQuestions.find((q) => q.id === 'points_ameliorer')

  const sheet = workbook.addWorksheet('Commentaires')
  const headerRow = sheet.addRow(headers)
  styleHeaderRow(headerRow)

  for (const row of numbered) {
    const reponses = (row.questionnaire_reponses ?? {}) as QuestionnaireReponses
    const forts = pointsForts
      ? formatQuestionnaireAnswerForExport(pointsForts, reponses.points_forts)
      : ''
    const ameliorer = pointsAmeliorer
      ? formatQuestionnaireAnswerForExport(pointsAmeliorer, reponses.points_ameliorer)
      : row.commentaire?.trim() ?? ''

    sheet.addRow([
      row.respondentNumber ?? '',
      row.sessions?.modules?.code ?? '',
      formatSessionDate(row.sessions?.date),
      row.sessions?.client ?? '',
      formatFormateur(row.sessions),
      forts,
      ameliorer,
    ])
  }

  ;[12, 12, 14, 24, 22, 48, 48].forEach((w, i) => {
    sheet.getColumn(i + 1).width = w
  })
  applyTableLayout(sheet, 1, headers.length)
}

async function appendBySessionSheet(workbook: ExcelJS.Workbook, rows: QuestionnaireExportRow[]) {
  const sessionIds = [...new Set(rows.map((r) => r.sessions?.id).filter(Boolean))]
  if (sessionIds.length <= 1) return

  const ratingQuestions = FORMATION_QUESTIONNAIRE.filter((q) => q.type === 'rating')
  const headers = [
    'Code formation',
    'Formation',
    'Date session',
    'Client',
    'Formateur',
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

  const sheet = workbook.addWorksheet('Par session')
  const headerRow = sheet.addRow(headers)
  styleHeaderRow(headerRow)

  for (const sessionRows of [...grouped.values()].sort((a, b) =>
    formatSessionDate(a[0]?.sessions?.date).localeCompare(
      formatSessionDate(b[0]?.sessions?.date),
      'fr'
    )
  )) {
    const session = sessionRows[0]?.sessions
    const averages = ratingQuestions.map((question) => {
      const values = ratingValues(sessionRows, question.id)
      return roundAverage(values) ?? '—'
    })

    sheet.addRow([
      session?.modules?.code ?? '',
      session?.modules?.titre ?? '',
      formatSessionDate(session?.date),
      session?.client ?? '',
      formatFormateur(session),
      sessionRows.length,
      ...averages,
    ])
  }

  applyTableLayout(sheet, 1, headers.length)
}

export async function buildQuestionnaireExcelBuffer(rows: QuestionnaireExportRow[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'CRM Formation Ringenwald'
  workbook.created = new Date()

  const logoBuffer = await loadLogoBuffer()

  await buildSummarySheet(workbook, rows, logoBuffer)
  await appendDetailSheet(workbook, rows)
  await appendBySessionSheet(workbook, rows)
  await buildChartsSheet(workbook, rows, logoBuffer)
  await appendCommentsSheet(workbook, rows)

  const arrayBuffer = await workbook.xlsx.writeBuffer()
  return Buffer.from(arrayBuffer)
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
    parts.push(`${options.sessionDateFrom ?? 'debut'}_${options.sessionDateTo ?? 'fin'}`)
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

export function getSampleQuestionnaireExportRows(): QuestionnaireExportRow[] {
  const sessionBase = {
    id: 'sample-session-1',
    date: '2026-07-15T08:00:00.000Z',
    client: 'Entreprise Demo SA',
    adresse: '12 rue de la Formation, 75001 Paris',
    modules: { code: 'INC-001', titre: 'Initiation incendie — équipier' },
    formateurs: { prenom: 'Jean', nom: 'Dupont' },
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
        recommandation: true,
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
        recommandation: true,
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
        recommandation: false,
        points_forts: 'Animation dynamique.',
        points_ameliorer: 'Salle un peu exiguë, climatisation insuffisante.',
      },
      '2026-07-15T17:00:00.000Z'
    ),
  ]
}
