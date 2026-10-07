import { NextRequest, NextResponse } from 'next/server'
import {
  fetchFilteredEvaluationRows,
} from '@/lib/evaluationFiltersServer'
import { parseEvaluationFilters } from '@/lib/evaluationFilters'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const filters = parseEvaluationFilters(request.nextUrl.searchParams)
    const evaluations = await fetchFilteredEvaluationRows(filters)

    return NextResponse.json({ evaluations })
  } catch (error) {
    console.error('Erreur API Evaluations GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la récupération des retours' },
      { status: 500 }
    )
  }
}
