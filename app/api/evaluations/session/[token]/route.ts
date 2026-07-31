import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { ensureInscriptionEvaluationToken } from '@/lib/sessionQuestionnaire'

type RouteParams = { params: Promise<{ token: string }> | { token: string } }

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { token } = await Promise.resolve(params)

    if (!token?.trim()) {
      return NextResponse.json({ error: 'Lien invalide ou expiré' }, { status: 404 })
    }

    const { data: session, error } = await supabaseAdmin
      .from('sessions')
      .select(`
        id,
        date,
        client,
        adresse,
        questionnaire_token,
        modules (code, titre)
      `)
      .eq('questionnaire_token', token.trim())
      .single()

    if (error || !session) {
      return NextResponse.json({ error: 'Session introuvable' }, { status: 404 })
    }

    const { data: inscriptions, error: insError } = await supabaseAdmin
      .from('inscriptions')
      .select(`
        id,
        token_evaluation,
        questionnaire_submitted_at,
        stagiaires (prenom, nom, entreprise)
      `)
      .eq('session_id', session.id)
      .in('statut', ['inscrit', 'confirme'])
      .order('date_inscription', { ascending: true })

    if (insError) throw insError

    const participants = await Promise.all(
      (inscriptions ?? []).map(async (row) => {
        const stagiaire = Array.isArray(row.stagiaires) ? row.stagiaires[0] : row.stagiaires
        const evaluationToken = await ensureInscriptionEvaluationToken(row.id)

        return {
          id: row.id,
          prenom: stagiaire?.prenom ?? '',
          nom: stagiaire?.nom ?? '',
          entreprise: stagiaire?.entreprise ?? null,
          evaluationToken,
          submitted: Boolean(row.questionnaire_submitted_at),
        }
      })
    )

    const module = Array.isArray(session.modules) ? session.modules[0] : session.modules

    return NextResponse.json({
      session: {
        id: session.id,
        date: session.date,
        client: session.client,
        adresse: session.adresse,
        module,
      },
      participants,
    })
  } catch (error) {
    console.error('Erreur API session questionnaire publique:', error)
    return NextResponse.json(
      { error: 'Erreur lors du chargement de la session' },
      { status: 500 }
    )
  }
}
