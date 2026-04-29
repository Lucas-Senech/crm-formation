import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { generateEmargementPDF } from '@/lib/generateAttestation'
import {
  fillEmargementTemplate,
  formatDuree,
  formatEmargementHeurePlage,
} from '@/lib/fillEmargementTemplate'
import { formatSessionDateShortParis } from '@/lib/sessionDateParis'
import { getSignaturePathForFormateur } from '@/lib/fillAttestationTemplate'
import { format } from 'date-fns'
import path from 'path'
import fs from 'fs'

export const dynamic = 'force-dynamic'

const pdfNoStoreHeaders = {
  'Content-Type': 'application/pdf',
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, private',
  Pragma: 'no-cache',
  Expires: '0',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
} as const

const jsonNoStoreHeaders = {
  'Cache-Control': 'private, no-store, must-revalidate',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
} as const

async function generateEmargementResponse(sessionId: string): Promise<NextResponse> {
  const { data: session, error: sessionError } = await supabaseAdmin
    .from('sessions')
    .select(
      `
        *,
        modules (
          titre,
          code,
          duree
        ),
        formateurs (
          id,
          nom,
          prenom
        ),
        inscriptions (
          *,
          stagiaires (
            nom,
            prenom,
            entreprise
          )
        )
      `
    )
    .eq('id', sessionId)
    .single()

  if (sessionError || !session) {
    return NextResponse.json(
      { error: 'Session non trouvée' },
      { status: 404, headers: jsonNoStoreHeaders }
    )
  }

  const templatePath = path.join(process.cwd(), 'public', 'emargement_template.pdf')
  const useTemplate = fs.existsSync(templatePath)

  if (useTemplate) {
    const moduleTitre = session.modules?.titre || 'Formation'
    const moduleCode = session.modules?.code || ''
    const formationLabel = moduleCode ? `${moduleTitre} (${moduleCode})` : moduleTitre
    const dureeLabel = formatDuree(session.modules?.duree ?? null)
    const clientLabel = session.client || '–'
    const adresseLabel = session.adresse || ''

    const dateObj = new Date(session.date)
    const dateLabel = new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Europe/Paris',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(dateObj)
    const heureLabel = formatEmargementHeurePlage(dateObj, session.modules?.duree ?? null)
    const formateurLabel = session.formateurs
      ? `${(session.formateurs.nom || '').toUpperCase()} ${session.formateurs.prenom || ''}`.trim()
      : '–'

    const formateur = session.formateurs as { id: string; nom: string; prenom: string } | undefined
    const signaturePath = formateur ? getSignaturePathForFormateur(formateur) : undefined

    const pdfBytes = await fillEmargementTemplate({
      formation: formationLabel,
      duree: dureeLabel,
      client: clientLabel,
      adresse: adresseLabel,
      date: dateLabel,
      heure: heureLabel,
      nom_formateur: formateurLabel,
      signaturePath,
    })

    const buffer = Buffer.from(pdfBytes)
    return new NextResponse(buffer, {
      headers: {
        ...pdfNoStoreHeaders,
        'Content-Disposition': `attachment; filename="emargement-${moduleCode || 'session'}-${format(new Date(session.date), 'yyyy-MM-dd')}.pdf"`,
      },
    })
  }

  const stagiaires = (session.inscriptions || []).map((inscription: any) => ({
    nom: inscription.stagiaires?.nom ?? '',
    prenom: inscription.stagiaires?.prenom ?? '',
    entreprise: inscription.stagiaires?.entreprise,
    present: inscription.presence_confirmee || false,
  }))

  const dateSession = new Date(session.date)
  const dateParis = formatSessionDateShortParis(dateSession)
  const pdf = generateEmargementPDF(
    {
      moduleTitre: session.modules?.titre || 'Formation',
      moduleCode: session.modules?.code || '',
      dateDebut: dateParis,
      dateFin: dateParis,
      lieu: `${session.client || ''} - ${session.adresse || ''}`.trim(),
      heurePlage: formatEmargementHeurePlage(dateSession, session.modules?.duree ?? null),
    },
    stagiaires
  )

  const pdfBlob = pdf.output('blob')
  const arrayBuffer = await pdfBlob.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  return new NextResponse(buffer, {
    headers: {
      ...pdfNoStoreHeaders,
      'Content-Disposition': `attachment; filename="emargement-${session.modules?.code || 'session'}-${format(new Date(session.date), 'yyyy-MM-dd')}.pdf"`,
    },
  })
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(params)
    const sessionId = resolvedParams.id
    if (!sessionId) {
      return NextResponse.json({ error: 'ID de session manquant' }, { status: 400, headers: jsonNoStoreHeaders })
    }
    return await generateEmargementResponse(sessionId)
  } catch (error) {
    console.error('Erreur API Émargement GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la génération du PDF' },
      { status: 500, headers: jsonNoStoreHeaders }
    )
  }
}

/** POST : même PDF que GET, mais jamais mis en cache par les intermédiaires (recommandé depuis l’app). */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(params)
    const sessionId = resolvedParams.id
    if (!sessionId) {
      return NextResponse.json({ error: 'ID de session manquant' }, { status: 400, headers: jsonNoStoreHeaders })
    }
    return await generateEmargementResponse(sessionId)
  } catch (error) {
    console.error('Erreur API Émargement POST:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la génération du PDF' },
      { status: 500, headers: jsonNoStoreHeaders }
    )
  }
}
