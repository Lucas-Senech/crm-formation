import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { generateEmargementPDF } from '@/lib/generateEmargement'
import { formatModuleDuree, formatSessionHoraire } from '@/lib/moduleUtils'
import { INSCRIPTION_STATUTS_OCCUPANTS } from '@/lib/sessionConstants'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'

export const dynamic = 'force-dynamic'
export const revalidate = 0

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
        *,
        modules (
          titre,
          code,
          duree,
          duree_unite
        ),
        formateurs (
          nom,
          prenom
        ),
        inscriptions (
          *,
          stagiaires (
            nom,
            prenom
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

    const stagiaires = (session.inscriptions || [])
      .filter(
        (inscription: { statut?: string | null }) =>
          !inscription.statut ||
          INSCRIPTION_STATUTS_OCCUPANTS.includes(
            inscription.statut as (typeof INSCRIPTION_STATUTS_OCCUPANTS)[number]
          )
      )
      .map((inscription: { stagiaires?: { nom?: string; prenom?: string } | null }) => ({
        nom: inscription.stagiaires?.nom?.trim() || 'Nom non renseigné',
        prenom: inscription.stagiaires?.prenom?.trim() || '',
      }))
      .sort((a: { nom: string }, b: { nom: string }) => a.nom.localeCompare(b.nom, 'fr'))

    const pdfBytes = await generateEmargementPDF({
      moduleTitre: session.modules?.titre || 'Formation',
      moduleCode: session.modules?.code || '',
      duree: formatModuleDuree(session.modules?.duree, session.modules?.duree_unite),
      client: session.client || 'Non spécifié',
      adresse: session.adresse || 'Non spécifié',
      date: format(new Date(session.date), 'dd MMMM yyyy', { locale: fr }),
      horaire: formatSessionHoraire(session.date, session.modules?.duree),
      formateurPrenom: session.formateurs?.prenom,
      formateurNom: session.formateurs?.nom,
      stagiaires,
    })

    const buffer = Buffer.from(pdfBytes)

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="emargement-${session.modules?.code || 'session'}-${format(new Date(session.date), 'yyyy-MM-dd')}.pdf"`,
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        Pragma: 'no-cache',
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
