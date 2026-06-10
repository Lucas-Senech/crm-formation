import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { unwrapRelation } from '@/lib/attestationService'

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

    // Récupérer les infos de l'inscription pour le nom de fichier
    const { data: inscription } = await supabaseAdmin
      .from('inscriptions')
      .select(`
        stagiaires (nom, prenom),
        sessions (modules (code))
      `)
      .eq('id', params.id)
      .single()

    const stagiaires = unwrapRelation(inscription?.stagiaires)
    const sessions = unwrapRelation(inscription?.sessions)
    const modules = unwrapRelation(sessions?.modules)

    // Générer un nom de fichier unique
    const timestamp = Date.now()
    const stagiaireNom = stagiaires?.nom || 'stagiaire'
    const stagiairePrenom = stagiaires?.prenom || ''
    const moduleCode = modules?.code || 'formation'
    const filename = `attestation-${stagiaireNom}-${stagiairePrenom}-${moduleCode}-${timestamp}.pdf`

    // Convertir le fichier en buffer
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Upload vers Supabase Storage
    const { data: uploadData, error: uploadError } = await supabaseAdmin.storage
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
      // Si la mise à jour échoue, supprimer le fichier uploadé
      await supabaseAdmin.storage
        .from('attestations')
        .remove([filename])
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
