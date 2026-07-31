import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { createEvaluationToken } from '@/lib/evaluationToken'

/** Corps attendu : tableau de stagiaires (même format que l'import CSV stagiaires). */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const sessionId = Array.isArray(params.id) ? params.id[0] : params.id
    if (!sessionId) {
      return NextResponse.json({ error: 'ID de session manquant' }, { status: 400 })
    }

    const body = await request.json()
    const { stagiaires } = body as { stagiaires?: Array<Record<string, unknown>> }

    if (!Array.isArray(stagiaires) || stagiaires.length === 0) {
      return NextResponse.json(
        { error: 'Un tableau de stagiaires est requis' },
        { status: 400 }
      )
    }

    const { data: session, error: sessionError } = await supabaseAdmin
      .from('sessions')
      .select('id, places_max')
      .eq('id', sessionId)
      .single()

    if (sessionError || !session) {
      return NextResponse.json({ error: 'Session non trouvée' }, { status: 404 })
    }

    const { count: inscriptionsCount } = await supabaseAdmin
      .from('inscriptions')
      .select('id', { count: 'exact', head: true })
      .eq('session_id', sessionId)
      .in('statut', ['inscrit', 'confirme'])

    const placesMax = session.places_max ?? 0
    const placesPrises = inscriptionsCount ?? 0
    // Si places_max est nul ou 0, on considère "illimité" pour ne pas bloquer l'import
    const unlimitedPlaces = !placesMax || placesMax <= 0
    let placesDisponibles = unlimitedPlaces ? Number.MAX_SAFE_INTEGER : Math.max(0, placesMax - placesPrises)

    const getStr = (v: unknown): string =>
      v != null && typeof v === 'string' ? v.trim() : ''

    const results: Array<{ stagiaire_id: string; nom: string; prenom: string }> = []
    const errors: string[] = []
    const skipped: string[] = []

    for (let i = 0; i < stagiaires.length; i++) {
      const row = stagiaires[i] as Record<string, unknown>
      const nom = getStr(row.nom)
      const prenom = getStr(row.prenom)
      // Entreprise obligatoire dans le modèle actuel : si vide, utiliser un libellé par défaut
      const entrepriseRaw = getStr(row.entreprise)
      const entreprise = entrepriseRaw || 'Non spécifié'
      const fonction = getStr(row.fonction) || 'Non spécifié'
      const notes = getStr(row.notes) || null

      if (!nom || !prenom) {
        errors.push(`Ligne ${i + 1}: nom et prénom requis.`)
        continue
      }

      if (!unlimitedPlaces && placesDisponibles <= 0) {
        errors.push(`Ligne ${i + 1} (${prenom} ${nom}): plus de place disponible.`)
        continue
      }

      let stagiaireId: string | null = null

      let query = supabaseAdmin
        .from('stagiaires')
        .select('id')
        .eq('nom', nom)
        .eq('prenom', prenom)
      query = query.eq('entreprise', entreprise)
      const { data: existing } = await query.maybeSingle()

      if (existing?.id) {
        stagiaireId = existing.id
      } else {
        const { data: created, error: createError } = await supabaseAdmin
          .from('stagiaires')
          .insert({
            nom,
            prenom,
            entreprise,
            fonction,
            notes,
          })
          .select('id')
          .single()
        if (createError) {
          errors.push(`Ligne ${i + 1} (${prenom} ${nom}): ${createError.message}`)
          continue
        }
        stagiaireId = created?.id ?? null
      }

      if (!stagiaireId) {
        errors.push(`Ligne ${i + 1} (${prenom} ${nom}): stagiaire introuvable après création.`)
        continue
      }

      const { data: existingInscription } = await supabaseAdmin
        .from('inscriptions')
        .select('id')
        .eq('session_id', sessionId)
        .eq('stagiaire_id', stagiaireId)
        .maybeSingle()

      if (existingInscription) {
        skipped.push(`Ligne ${i + 1} (${prenom} ${nom}): déjà inscrit à cette session.`)
        continue
      }

      const { error: insError } = await supabaseAdmin
        .from('inscriptions')
        .insert({
          session_id: sessionId,
          stagiaire_id: stagiaireId,
          statut: 'inscrit',
          token_evaluation: createEvaluationToken(),
        })

      if (insError) {
        errors.push(`Ligne ${i + 1} (${prenom} ${nom}): ${insError.message}`)
        continue
      }

      placesDisponibles -= 1
      results.push({ stagiaire_id: stagiaireId, nom, prenom })
    }

    return NextResponse.json(
      {
        success: true,
        count: results.length,
        inscrits: results,
        skipped: skipped.length,
        errors: errors.length > 0 ? errors : undefined,
        warnings: skipped.length > 0 ? skipped : undefined,
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('Erreur API inscriptions bulk:', error)
    return NextResponse.json(
      { error: 'Erreur lors de l\'inscription en masse' },
      { status: 500 }
    )
  }
}
