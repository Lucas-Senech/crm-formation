import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import {
  INSCRIPTION_ATTESTATION_SELECT,
  generateAttestationBytes,
  normalizeInscriptionForAttestation,
  saveAttestationForInscription,
  unwrapRelation,
} from '@/lib/attestationService'
import { mergePdfDocuments } from '@/lib/mergePdfs'
import { format } from 'date-fns'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(params)
    const sessionId = resolvedParams.id

    const { data: session, error: sessionError } = await supabaseAdmin
      .from('sessions')
      .select(`
        id,
        date,
        modules (
          code
        ),
        inscriptions (
          ${INSCRIPTION_ATTESTATION_SELECT}
        )
      `)
      .eq('id', sessionId)
      .single()

    if (sessionError || !session) {
      return NextResponse.json({ error: 'Session non trouvée' }, { status: 404 })
    }

    const presentInscriptions = (session.inscriptions || [])
      .map((inscription) => normalizeInscriptionForAttestation(inscription as Record<string, unknown>))
      .filter((inscription): inscription is NonNullable<typeof inscription> => inscription !== null)
      .filter((inscription) => inscription.presence_confirmee)
      .sort((a, b) => a.stagiaires.nom.localeCompare(b.stagiaires.nom, 'fr'))

    if (presentInscriptions.length === 0) {
      return NextResponse.json(
        { error: 'Aucun stagiaire présent. Marquez les présences avant de télécharger les attestations.' },
        { status: 400 }
      )
    }

    const pdfBytesList: Uint8Array[] = []

    for (const inscription of presentInscriptions) {
      const pdfBytes = await generateAttestationBytes(inscription)
      pdfBytesList.push(pdfBytes)

      if (!inscription.attestation_delivree) {
        await saveAttestationForInscription(inscription, pdfBytes)
      }
    }

    const mergedPdf = await mergePdfDocuments(pdfBytesList)
    const buffer = Buffer.from(mergedPdf)
    const moduleCode = unwrapRelation(session.modules)?.code || 'session'
    const sessionDate = format(new Date(session.date), 'yyyy-MM-dd')

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="attestations-${moduleCode}-${sessionDate}.pdf"`,
      },
    })
  } catch (error) {
    console.error('Erreur API Attestations session GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la génération des attestations' },
      { status: 500 }
    )
  }
}
