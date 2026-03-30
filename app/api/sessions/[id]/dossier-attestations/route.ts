import { NextRequest, NextResponse } from 'next/server'
import { PDFDocument } from 'pdf-lib'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { fetchAttestationPdfBytes } from '@/lib/attestationStorageDownload'
import { mergePdfBuffers } from '@/lib/mergePdfBuffers'
import { buildDossierAttestationsCover } from '@/lib/buildDossierAttestationsCover'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'

export const dynamic = 'force-dynamic'

function safeAsciiFilename(name: string): string {
  const s = name.replace(/[^\x20-\x7E]/g, '_').replace(/[/\\?%*:|"<>]/g, '_')
  return s.slice(0, 180) || 'dossier-attestations'
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolved = await Promise.resolve(params)
    const sessionId = resolved.id
    if (!sessionId) {
      return NextResponse.json({ error: 'ID de session manquant' }, { status: 400 })
    }

    const { data: session, error } = await supabaseAdmin
      .from('sessions')
      .select(
        `
        id,
        date,
        client,
        adresse,
        modules ( titre, code ),
        inscriptions (
          id,
          attestation_url,
          attestation_delivree,
          presence_confirmee,
          stagiaires ( nom, prenom )
        )
      `
      )
      .eq('id', sessionId)
      .single()

    if (error || !session) {
      return NextResponse.json({ error: 'Session non trouvée' }, { status: 404 })
    }

    const withPdf = (session.inscriptions || []).filter(
      (i: { attestation_url?: string | null; attestation_delivree?: boolean }) =>
        Boolean(i.attestation_url) && i.attestation_delivree
    ) as Array<{
      attestation_url: string
      stagiaires?: { nom?: string; prenom?: string }
    }>

    if (withPdf.length === 0) {
      return NextResponse.json(
        { error: 'Aucune attestation enregistrée pour cette session' },
        { status: 400 }
      )
    }

    withPdf.sort((a, b) => {
      const na = (a.stagiaires?.nom || '').localeCompare(b.stagiaires?.nom || '', 'fr', {
        sensitivity: 'base',
      })
      if (na !== 0) return na
      return (a.stagiaires?.prenom || '').localeCompare(b.stagiaires?.prenom || '', 'fr', {
        sensitivity: 'base',
      })
    })

    const buffers: Uint8Array[] = []
    for (const ins of withPdf) {
      const got = await fetchAttestationPdfBytes(supabaseAdmin, ins.attestation_url!)
      if ('error' in got) {
        console.error('Échec attestation:', got.error, ins.attestation_url)
        return NextResponse.json(
          { error: `Attestation illisible : ${got.error}` },
          { status: 502 }
        )
      }
      buffers.push(got.bytes)
    }

    let first: PDFDocument
    try {
      first = await PDFDocument.load(buffers[0])
    } catch (loadErr) {
      console.error('PDF invalide (première attestation):', loadErr)
      return NextResponse.json(
        { error: 'Impossible de lire le PDF d’une attestation (fichier corrompu ou police incompatible).' },
        { status: 422 }
      )
    }
    const firstPage = first.getPage(0)
    const { width, height } = firstPage.getSize()

    const moduleCode = (session.modules as { code?: string } | null)?.code || ''
    const moduleTitre = (session.modules as { titre?: string } | null)?.titre || ''
    const formationLine = moduleCode
      ? `${moduleTitre} (${moduleCode})`
      : moduleTitre || 'Formation'

    const d = new Date(session.date)
    const dateLine =
      format(d, 'dd MMMM yyyy', { locale: fr }) +
      (format(d, 'HH:mm', { locale: fr }) !== '00:00'
        ? ` à ${format(d, 'HH:mm', { locale: fr })}`
        : '')

    const coverBytes = await buildDossierAttestationsCover({
      width,
      height,
      client: session.client || '',
      formationLine,
      dateLine,
      adresse: session.adresse || '',
      countAttestations: buffers.length,
    })

    let merged: Uint8Array
    try {
      merged = await mergePdfBuffers([coverBytes, ...buffers])
    } catch (mergeErr) {
      console.error('Fusion PDF dossier:', mergeErr)
      return NextResponse.json(
        { error: 'Échec de la fusion des PDF. Vérifiez que chaque attestation est un PDF standard.' },
        { status: 500 }
      )
    }

    const clientPart = safeAsciiFilename((session.client || 'client').replace(/\s+/g, '-'))
    const codePart = safeAsciiFilename((moduleCode || 'formation').replace(/\s+/g, '-'))
    const filename = `Dossier-${clientPart}-${codePart}.pdf`

    return new NextResponse(Buffer.from(merged), {
      headers: {
        'Content-Type': 'application/pdf',
        'Cache-Control': 'no-store',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  } catch (e) {
    console.error('Erreur dossier-attestations:', e)
    return NextResponse.json(
      { error: 'Erreur lors de la génération du dossier PDF' },
      { status: 500 }
    )
  }
}
