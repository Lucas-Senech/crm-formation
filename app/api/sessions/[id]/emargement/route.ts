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
import { fr } from 'date-fns/locale'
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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(params)
    const sessionId = resolvedParams.id

    // Récupérer la session avec module (titre, code, duree), formateur et inscriptions
    const { data: session, error: sessionError } = await supabaseAdmin
      .from('sessions')
      .select(`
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
      `)
      .eq('id', sessionId)
      .single()

    if (sessionError || !session) {
      return NextResponse.json(
        { error: 'Session non trouvée' },
        {
          status: 404,
          headers: {
            'Cache-Control': 'private, no-store, must-revalidate',
            'CDN-Cache-Control': 'no-store',
            'Vercel-CDN-Cache-Control': 'no-store',
          },
        }
      )
    }

    const templatePath = path.join(process.cwd(), 'public', 'emargement_template.pdf')
    const useTemplate = fs.existsSync(templatePath)

    if (useTemplate) {
      // Remplissage automatique du template avec les données de la session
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

    // Fallback : génération jsPDF si le template n'est pas présent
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
  } catch (error) {
    console.error('Erreur API Émargement GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la génération du PDF' },
      {
        status: 500,
        headers: {
          'Cache-Control': 'private, no-store, must-revalidate',
          'CDN-Cache-Control': 'no-store',
          'Vercel-CDN-Cache-Control': 'no-store',
        },
      }
    )
  }
}
