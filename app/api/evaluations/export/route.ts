import { NextRequest, NextResponse } from 'next/server'
import {
  buildQuestionnaireExcelBuffer,
  questionnaireExportFilename,
} from '@/lib/exportQuestionnaireExcel'
import { parseEvaluationFilters } from '@/lib/evaluationFilters'
import { fetchFilteredEvaluationRows } from '@/lib/evaluationFiltersServer'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const filters = parseEvaluationFilters(request.nextUrl.searchParams)
    const rows = await fetchFilteredEvaluationRows(filters)

    if (rows.length === 0) {
      return NextResponse.json(
        { error: 'Aucun retour ne correspond aux filtres sélectionnés' },
        { status: 404 }
      )
    }

    const moduleCode =
      filters.moduleId && rows[0]?.sessions?.modules?.code
        ? rows[0].sessions.modules.code
        : undefined

    const buffer = await buildQuestionnaireExcelBuffer(rows)
    const filename = questionnaireExportFilename(
      {
        sessionId: filters.sessionId,
        sessionDateFrom: filters.sessionDateFrom,
        sessionDateTo: filters.sessionDateTo,
        client: filters.client,
        moduleCode,
      },
      rows
    )

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('Erreur export questionnaire Excel:', error)
    return NextResponse.json(
      { error: 'Erreur lors de l\'export Excel' },
      { status: 500 }
    )
  }
}
