import { NextResponse } from 'next/server'
import {
  buildQuestionnaireExcelBuffer,
  getSampleQuestionnaireExportRows,
  questionnaireExportFilename,
} from '@/lib/exportQuestionnaireExcel'

/** Aperçu du format Excel avec données fictives — disponible uniquement en développement. */
export async function GET() {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Non disponible en production' }, { status: 404 })
  }

  const rows = getSampleQuestionnaireExportRows()
  const buffer = await buildQuestionnaireExcelBuffer(rows)
  const filename = questionnaireExportFilename({}, rows)

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}
