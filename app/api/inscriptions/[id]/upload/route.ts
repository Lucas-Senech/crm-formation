import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import {
  INSCRIPTION_ATTESTATION_SELECT,
  normalizeInscriptionForAttestation,
  getAttestationStorageKey,
  uploadAttestationPdfToStorage,
} from '@/lib/attestationService'

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json(
        { error: 'Aucun fichier fourni' },
        { status: 400 }
      )
    }

    // Validation type MIME
    if (file.type !== 'application/pdf') {
      return NextResponse.json(
        { error: 'Seuls les fichiers PDF sont acceptés' },
        { status: 400 }
      )
    }

    // Validation taille (10MB max)
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'Le fichier ne doit pas dépasser 10MB' },
        { status: 400 }
      )
    }

    const { data: inscriptionRow, error: fetchError } = await supabaseAdmin
      .from('inscriptions')
      .select(INSCRIPTION_ATTESTATION_SELECT)
      .eq('id', params.id)
      .single()

    if (fetchError || !inscriptionRow) {
      return NextResponse.json({ error: 'Inscription non trouvée' }, { status: 404 })
    }

    const inscription = normalizeInscriptionForAttestation(inscriptionRow)
    if (!inscription) {
      return NextResponse.json(
        { error: 'Données d\'inscription incomplètes pour le classement Storage' },
        { status: 500 }
      )
    }

    const { data: existingRow } = await supabaseAdmin
      .from('inscriptions')
      .select('attestation_url')
      .eq('id', params.id)
      .maybeSingle()

    const storageKey = getAttestationStorageKey(inscription)

    // Convertir le fichier en buffer
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    let attestationUrl: string
    try {
      attestationUrl = await uploadAttestationPdfToStorage(
        storageKey,
        buffer,
        existingRow?.attestation_url
      )
    } catch (uploadError) {
      console.error('Erreur upload Supabase Storage:', uploadError)
      return NextResponse.json(
        { error: 'Erreur lors de l\'upload de l\'attestation' },
        { status: 500 }
      )
    }

    // Mettre à jour l'inscription
    const { data, error } = await supabaseAdmin
      .from('inscriptions')
      .update({
        attestation_url: attestationUrl,
        attestation_delivree: true,
        date_attestation: new Date().toISOString(),
      })
      .eq('id', params.id)
      .select()
      .single()

    if (error) {
      await supabaseAdmin.storage.from('attestations').remove([storageKey])
      throw error
    }

    return NextResponse.json({ 
      success: true, 
      inscription: data,
      url: attestationUrl 
    })
  } catch (error) {
    console.error('Erreur API Upload POST:', error)
    return NextResponse.json(
      { error: 'Erreur lors de l\'upload du fichier' },
      { status: 500 }
    )
  }
}
