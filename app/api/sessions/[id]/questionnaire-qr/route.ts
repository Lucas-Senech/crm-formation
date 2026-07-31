import { NextRequest, NextResponse } from 'next/server'
import { buildSessionQuestionnairePublicUrl } from '@/lib/evaluationToken'
import { generateQrDataUrl, generateQrPngBuffer } from '@/lib/qrCode'
import {
  ensureInscriptionEvaluationTokens,
  ensureSessionQuestionnaireToken,
} from '@/lib/sessionQuestionnaire'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(params)
    const sessionId = resolvedParams.id

    if (!sessionId) {
      return NextResponse.json({ error: 'ID de session manquant' }, { status: 400 })
    }

    const token = await ensureSessionQuestionnaireToken(sessionId)
    await ensureInscriptionEvaluationTokens(sessionId)

    const origin = request.nextUrl.origin
    const url = buildSessionQuestionnairePublicUrl(token, origin)

    const format = request.nextUrl.searchParams.get('format')
    if (format === 'png') {
      const buffer = await generateQrPngBuffer(url, 800)
      return new NextResponse(new Uint8Array(buffer), {
        headers: {
          'Content-Type': 'image/png',
          'Content-Disposition': `inline; filename="qr-questionnaire-${sessionId.slice(0, 8)}.png"`,
          'Cache-Control': 'private, no-store',
        },
      })
    }

    const qrDataUrl = await generateQrDataUrl(url, 512)

    return NextResponse.json({
      token,
      url,
      qrDataUrl,
    })
  } catch (error) {
    console.error('Erreur génération QR questionnaire:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la génération du QR code' },
      { status: 500 }
    )
  }
}
