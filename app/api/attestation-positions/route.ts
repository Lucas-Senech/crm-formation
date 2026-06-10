import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import { loadAttestationPositions } from '@/lib/generateAttestation'
import { mergeAttestationPositions, type AttestationPositions } from '@/lib/attestationPositions'

const POSITIONS_PATH = path.join(process.cwd(), 'public/templates/attestation-positions.json')

export async function GET() {
  return NextResponse.json({ positions: loadAttestationPositions() })
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const positions = mergeAttestationPositions(body.positions as Partial<AttestationPositions>)

    if (!body.positions || typeof body.positions !== 'object') {
      return NextResponse.json({ error: 'Positions invalides' }, { status: 400 })
    }

    fs.writeFileSync(POSITIONS_PATH, JSON.stringify(positions, null, 2), 'utf8')

    return NextResponse.json({ success: true, positions })
  } catch (error) {
    console.error('Erreur sauvegarde positions:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la sauvegarde' },
      { status: 500 }
    )
  }
}
