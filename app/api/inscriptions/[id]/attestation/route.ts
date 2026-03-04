import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { generateAttestationPDF } from '@/lib/generateAttestation'
import { fillAttestationTemplate, getSignaturePathForFormateur } from '@/lib/fillAttestationTemplate'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import path from 'path'
import fs from 'fs'

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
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
      .eq('id', params.id)
      .single()

    if (inscriptionError || !inscription) {
      return NextResponse.json(
        { error: 'Inscription non trouvée' },
        { status: 404 }
      )
    }

    // Vérifier que le stagiaire était présent
    if (!inscription.presence_confirmee) {
      return NextResponse.json(
        { error: 'Le stagiaire doit être présent pour recevoir une attestation' },
        { status: 400 }
      )
    }

    // Préparer les données pour l'attestation
    const sessionDate = new Date(inscription.sessions.date)
    const dateDebut = format(sessionDate, 'dd/MM/yyyy', { locale: fr })
    const dateFin = format(sessionDate, 'dd/MM/yyyy', { locale: fr })
    const dateDelivrance = format(new Date(), 'dd/MM/yyyy', { locale: fr })
    const dateSessionLabel = dateDebut
    const lieuLabel = (inscription.sessions.adresse || '').trim() || 'Non spécifié'
    const moduleTitre = inscription.sessions.modules?.titre || 'Formation'
    const moduleCode = inscription.sessions.modules?.code || ''
    const formationLabel = moduleCode ? `${moduleTitre} (${moduleCode})` : moduleTitre
    const clientLabel = inscription.sessions.client || ''
    const formateurLabel = inscription.sessions.formateurs
      ? `${inscription.sessions.formateurs.prenom || ''} ${(inscription.sessions.formateurs.nom || '').toUpperCase()}`.trim()
      : '–'

    const templatePath = path.join(process.cwd(), 'public', 'attestation_template.pdf')
    const useTemplate = fs.existsSync(templatePath)

    let buffer: Buffer

    if (useTemplate) {
      const formateur = inscription.sessions.formateurs as { id: string; nom: string; prenom: string } | undefined
      const signaturePath = formateur ? getSignaturePathForFormateur(formateur) : undefined
      const pdfBytes = await fillAttestationTemplate({
        stagiaireNom: inscription.stagiaires.nom,
        stagiairePrenom: inscription.stagiaires.prenom,
        formation: formationLabel,
        date_session: dateSessionLabel,
        lieu: lieuLabel,
        client: clientLabel,
        formateur: formateurLabel,
        signaturePath,
        date_delivrance: dateDelivrance,
      })
      buffer = Buffer.from(pdfBytes)
    } else {
      let dateFinValidite: string | undefined
      if (inscription.date_fin_validite) {
        dateFinValidite = format(new Date(inscription.date_fin_validite), 'dd/MM/yyyy', { locale: fr })
      } else if (inscription.sessions.modules?.duree_validite) {
        const validiteDate = new Date()
        validiteDate.setMonth(validiteDate.getMonth() + inscription.sessions.modules.duree_validite)
        dateFinValidite = format(validiteDate, 'dd/MM/yyyy', { locale: fr })
      }

      const pdf = generateAttestationPDF({
        stagiaireNom: inscription.stagiaires.nom,
        stagiairePrenom: inscription.stagiaires.prenom,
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
      buffer = Buffer.from(arrayBuffer)
    }

    // Générer un nom de fichier unique
    const timestamp = Date.now()
    const filename = `attestation-${inscription.stagiaires.nom}-${inscription.stagiaires.prenom}-${inscription.sessions.modules?.code || 'formation'}-${timestamp}.pdf`

    // Upload vers Supabase Storage
    const { error: uploadError } = await supabaseAdmin.storage
      .from('attestations')
      .upload(filename, buffer, {
        contentType: 'application/pdf',
        upsert: false,
      })

    if (uploadError) {
      console.error('Erreur upload Supabase Storage:', uploadError)
      return NextResponse.json(
        { error: 'Erreur lors de l\'upload de l\'attestation' },
        { status: 500 }
      )
    }

    // Obtenir l'URL publique
    const { data: urlData } = supabaseAdmin.storage
      .from('attestations')
      .getPublicUrl(filename)

    const attestationUrl = urlData.publicUrl

    // Mettre à jour l'inscription
    const { data: updatedInscription, error: updateError } = await supabaseAdmin
      .from('inscriptions')
      .update({
        attestation_url: attestationUrl,
        attestation_delivree: true,
        date_attestation: new Date().toISOString(),
      })
      .eq('id', params.id)
      .select()
      .single()

    if (updateError) {
      // Si la mise à jour échoue, supprimer le fichier uploadé
      await supabaseAdmin.storage
        .from('attestations')
        .remove([filename])
      
      throw updateError
    }

    return NextResponse.json({
      success: true,
      inscription: updatedInscription,
      url: attestationUrl,
    })
  } catch (error) {
    console.error('Erreur API Attestation POST:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la génération de l\'attestation' },
      { status: 500 }
    )
  }
}
