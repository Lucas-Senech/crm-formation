import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import {
  INSCRIPTION_ATTESTATION_SELECT,
  generateAttestationBytes,
  normalizeInscriptionForAttestation,
  saveAttestationForInscription,
} from '@/lib/attestationService'

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { data: inscription, error: inscriptionError } = await supabaseAdmin
      .from('inscriptions')
      .select(INSCRIPTION_ATTESTATION_SELECT)
      .eq('id', params.id)
      .single()

    if (inscriptionError || !inscription) {
      return NextResponse.json(
        { error: 'Inscription non trouvée' },
        { status: 404 }
      )
    }

    const typedInscription = normalizeInscriptionForAttestation(inscription)

    if (!typedInscription) {
      return NextResponse.json(
        { error: 'Données d\'inscription incomplètes (nom, prénom ou session manquant)' },
        { status: 500 }
      )
    }

    if (!typedInscription.presence_confirmee) {
      return NextResponse.json(
        { error: 'Le stagiaire doit être présent pour recevoir une attestation' },
        { status: 400 }
      )
    }

    const pdfBytes = await generateAttestationBytes(typedInscription)
    const attestationUrl = await saveAttestationForInscription(typedInscription, pdfBytes)

    const { data: updatedInscription, error: fetchError } = await supabaseAdmin
      .from('inscriptions')
      .select('*')
      .eq('id', params.id)
      .single()

    if (fetchError) {
      throw fetchError
    }

    return NextResponse.json({
      success: true,
      inscription: updatedInscription,
      url: attestationUrl,
    })
  } catch (error) {
    console.error('Erreur API Attestation POST:', error)
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'Erreur lors de la génération de l\'attestation'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
