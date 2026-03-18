import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { generateEmargementPDF } from '@/lib/generateAttestation'
import { fillEmargementTemplate, formatDuree } from '@/lib/fillEmargementTemplate'
import { getSignaturePathForFormateur } from '@/lib/fillAttestationTemplate'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import path from 'path'
import fs from 'fs'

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
        { status: 404 }
      )
    }

    const templatePath = path.join(process.cwd(), 'public', 'emargement_template.pdf')
    const useTemplate = fs.existsSync(templatePath)

    if (useTemplate) {
      // Remplissage automatique du template avec les données de la session
      const moduleTitre = session.modules?.titre || 'Formation'
      const moduleCode = session.modules?.code || ''
      const formationLabel = moduleCode ? `${moduleTitre} (${moduleTitre})` : moduleTitre
      const dureeLabel = formatDuree(session.modules?.duree ?? null)
      const clientLabel = session.client || '–'
      const adresseLabel = session.adresse || ''

      // Éviter les décalages de fuseau : on formate la date avec Date,
      // mais on lit l'heure brute telle qu'elle est stockée dans la chaîne.
      const rawDate = String(session.date)
      const dateObj = new Date(rawDate)
      const dateLabel = format(dateObj, 'dd/MM/yyyy', { locale: fr })
      const heureLabel = rawDate.length >= 16 ? rawDate.slice(11, 16) : format(dateObj, 'HH:mm', { locale: fr })
      const formateurLabel = session.formateurs
        ? `${session.formateurs.prenom || ''} ${(session.formateurs.nom || '').toUpperCase()}`.trim()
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
          'Content-Type': 'application/pdf',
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

    const pdf = generateEmargementPDF(
      {
        moduleTitre: session.modules?.titre || 'Formation',
        moduleCode: session.modules?.code || '',
        dateDebut: format(new Date(session.date), 'dd/MM/yyyy', { locale: fr }),
        dateFin: format(new Date(session.date), 'dd/MM/yyyy', { locale: fr }),
        lieu: `${session.client || ''} - ${session.adresse || ''}`.trim(),
      },
      stagiaires
    )

    const pdfBlob = pdf.output('blob')
    const arrayBuffer = await pdfBlob.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="emargement-${session.modules?.code || 'session'}-${format(new Date(session.date), 'yyyy-MM-dd')}.pdf"`,
      },
    })
  } catch (error) {
    console.error('Erreur API Émargement GET:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la génération du PDF' },
      { status: 500 }
    )
  }
}
