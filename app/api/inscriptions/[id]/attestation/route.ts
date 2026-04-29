import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { generateAttestationPDF } from '@/lib/generateAttestation'
import { fillAttestationTemplate, getSignaturePathForFormateur } from '@/lib/fillAttestationTemplate'
import { formatSessionDateShortParis } from '@/lib/sessionDateParis'
import { attestationStorageKeyCandidates } from '@/lib/attestationStorageDownload'
import path from 'path'
import fs from 'fs'

export const maxDuration = 60
export const dynamic = 'force-dynamic'

const noStoreJsonHeaders = {
  'Cache-Control': 'private, no-store, must-revalidate',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
} as const

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(params)
    const inscriptionId = resolvedParams.id

    // Récupérer l'inscription avec toutes les données nécessaires
    const { data: inscription, error: inscriptionError } = await supabaseAdmin
      .from('inscriptions')
      .select(`
        *,
        stagiaires (
          nom,
          prenom
        ),
        sessions (
          date,
          client,
          adresse,
          modules (
            titre,
            code,
            duree_validite
          ),
          formateurs (
            id,
            nom,
            prenom
          )
        )
      `)
      .eq('id', inscriptionId)
      .single()

    if (inscriptionError || !inscription) {
      return NextResponse.json(
        { error: 'Inscription non trouvée' },
        { status: 404, headers: noStoreJsonHeaders }
      )
    }

    const stagiaire = inscription.stagiaires as { nom: string | null; prenom: string | null } | null
    if (!stagiaire) {
      return NextResponse.json(
        { error: 'Données du stagiaire introuvables pour cette inscription' },
        { status: 400, headers: noStoreJsonHeaders }
      )
    }

    // Vérifier que le stagiaire était présent
    if (!inscription.presence_confirmee) {
      return NextResponse.json(
        { error: 'Le stagiaire doit être présent pour recevoir une attestation' },
        { status: 400, headers: noStoreJsonHeaders }
      )
    }

    const stagiaireNom = String(stagiaire.nom ?? '').trim()
    const stagiairePrenom = String(stagiaire.prenom ?? '').trim()
    if (!stagiaireNom && !stagiairePrenom) {
      return NextResponse.json(
        { error: 'Nom du stagiaire manquant' },
        { status: 400, headers: noStoreJsonHeaders }
      )
    }

    // Préparer les données pour l'attestation (dates affichées en Europe/Paris)
    const sessionDate = new Date(inscription.sessions.date)
    const dateDelivrance = formatSessionDateShortParis(new Date())
    const dateSessionLabel = formatSessionDateShortParis(sessionDate)
    const lieuLabel = (inscription.sessions.adresse || '').trim() || 'Non spécifié'
    const moduleTitre = inscription.sessions.modules?.titre || 'Formation'
    const moduleCode = inscription.sessions.modules?.code || ''
    const formationLabel = moduleCode ? `${moduleTitre} (${moduleCode})` : moduleTitre
    const clientLabel = inscription.sessions.client || ''
    const formateurLabel = inscription.sessions.formateurs
      ? `${(inscription.sessions.formateurs.nom || '').toUpperCase()} ${inscription.sessions.formateurs.prenom || ''}`.trim()
      : '–'

    let dateFinValidite: string | undefined
    if (inscription.date_fin_validite) {
      dateFinValidite = formatSessionDateShortParis(new Date(inscription.date_fin_validite))
    } else if (inscription.sessions.modules?.duree_validite) {
      const validiteDate = new Date()
      validiteDate.setMonth(validiteDate.getMonth() + inscription.sessions.modules.duree_validite)
      dateFinValidite = formatSessionDateShortParis(validiteDate)
    }

    const buildJsPdfBufferAsync = async (): Promise<Buffer> => {
      const pdf = generateAttestationPDF({
        stagiaireNom,
        stagiairePrenom,
        moduleTitre,
        moduleCode,
        dateDebut: dateSessionLabel,
        dateFin: dateSessionLabel,
        lieu: lieuLabel,
        dateDelivrance,
        dateFinValidite,
      })
      const pdfBlob = pdf.output('blob')
      const arrayBuffer = await pdfBlob.arrayBuffer()
      return Buffer.from(arrayBuffer)
    }

    const templatePath = path.join(process.cwd(), 'public', 'attestation_template.pdf')
    const useTemplate = fs.existsSync(templatePath)

    let buffer: Buffer

    if (useTemplate) {
      const formateur = inscription.sessions.formateurs as { id: string; nom: string; prenom: string } | undefined
      const signaturePath = formateur ? getSignaturePathForFormateur(formateur) : undefined
      try {
        const pdfBytes = await fillAttestationTemplate({
          stagiaireNom,
          stagiairePrenom,
          formation: formationLabel,
          date_session: dateSessionLabel,
          lieu: lieuLabel,
          client: clientLabel,
          formateur: formateurLabel,
          signaturePath,
          date_delivrance: dateDelivrance,
        })
        buffer = Buffer.from(pdfBytes)
      } catch (e) {
        console.error(
          "Attestation : échec du remplissage du template PDF (repli sur l'attestation générée jsPDF):",
          e
        )
        buffer = await buildJsPdfBufferAsync()
      }
    } else {
      buffer = await buildJsPdfBufferAsync()
    }

    // Clé Storage : ASCII sûr (évite échecs avec accents, espaces, / dans les noms)
    const timestamp = Date.now()
    const filename = `attestation-${inscriptionId}-${timestamp}.pdf`

    const prevUrl = inscription.attestation_url as string | null | undefined
    if (prevUrl) {
      const keys = new Set(attestationStorageKeyCandidates(prevUrl))
      for (const key of keys) {
        const { error: remErr } = await supabaseAdmin.storage.from('attestations').remove([key])
        if (remErr) {
          console.warn('[attestation] Suppression ancien PDF ignorée:', key, remErr.message)
        }
      }
    }

    const { error: uploadError } = await supabaseAdmin.storage
      .from('attestations')
      .upload(filename, buffer, {
        contentType: 'application/pdf',
        upsert: false,
      })

    if (uploadError) {
      console.error('Erreur upload Supabase Storage:', uploadError)
      return NextResponse.json(
        { error: "Erreur lors de l'upload de l'attestation" },
        { status: 500, headers: noStoreJsonHeaders }
      )
    }

    const { data: urlData } = supabaseAdmin.storage
      .from('attestations')
      .getPublicUrl(filename)

    const attestationUrl = urlData.publicUrl

    const { data: updatedInscription, error: updateError } = await supabaseAdmin
      .from('inscriptions')
      .update({
        attestation_url: attestationUrl,
        attestation_delivree: true,
        date_attestation: new Date().toISOString(),
      })
      .eq('id', inscriptionId)
      .select()
      .single()

    if (updateError) {
      await supabaseAdmin.storage.from('attestations').remove([filename])

      throw updateError
    }

    return NextResponse.json(
      {
        success: true,
        inscription: updatedInscription,
        url: attestationUrl,
      },
      { headers: noStoreJsonHeaders }
    )
  } catch (error) {
    console.error('Erreur API Attestation POST:', error)
    return NextResponse.json(
      { error: "Erreur lors de la génération de l'attestation" },
      { status: 500, headers: noStoreJsonHeaders }
    )
  }
}
