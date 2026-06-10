import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import { loadEmargementPositions } from '@/lib/generateEmargement'
import { mergeEmargementPositions, type EmargementPositions } from '@/lib/emargementPositions'

const POSITIONS_PATH = path.join(process.cwd(), 'public/templates/emargement-positions.json')

export async function GET() {
  return NextResponse.json({ positions: loadEmargementPositions() })
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()

    if (!body.positions || typeof body.positions !== 'object') {
      return NextResponse.json({ error: 'Positions invalides' }, { status: 400 })
    }

    const positions = mergeEmargementPositions(body.positions as Partial<EmargementPositions>)
    fs.writeFileSync(POSITIONS_PATH, JSON.stringify(positions, null, 2), 'utf8')

    return NextResponse.json({ success: true, positions })
  } catch (error) {
    console.error('Erreur sauvegarde positions émargement:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la sauvegarde' },
      { status: 500 }
    )
  }
}
