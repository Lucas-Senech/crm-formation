import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    // Statistiques principales avec gestion d'erreurs
    const [stagiairesRes, modulesRes, sessionsRes, inscriptionsRes] = await Promise.allSettled([
      supabaseAdmin.from('stagiaires').select('id', { count: 'exact', head: true }),
      supabaseAdmin.from('modules').select('id', { count: 'exact', head: true }).eq('actif', true),
      supabaseAdmin.from('sessions').select('id', { count: 'exact', head: true }).eq('statut', 'planifiee'),
      supabaseAdmin.from('inscriptions').select('id', { count: 'exact', head: true }),
    ])

    const stagiaires = stagiairesRes.status === 'fulfilled' ? stagiairesRes.value : { count: 0, error: null }
    const modules = modulesRes.status === 'fulfilled' ? modulesRes.value : { count: 0, error: null }
    const sessions = sessionsRes.status === 'fulfilled' ? sessionsRes.value : { count: 0, error: null }
    const inscriptions = inscriptionsRes.status === 'fulfilled' ? inscriptionsRes.value : { count: 0, error: null }

    if (stagiaires.error) console.error('Erreur stagiaires:', stagiaires.error)
    if (modules.error) console.error('Erreur modules:', modules.error)
    if (sessions.error) console.error('Erreur sessions:', sessions.error)
    if (inscriptions.error) console.error('Erreur inscriptions:', inscriptions.error)

    // Sessions en cours et terminées avec gestion d'erreurs
    const [sessionsEnCoursRes, sessionsTermineesRes] = await Promise.allSettled([
      supabaseAdmin.from('sessions').select('id', { count: 'exact', head: true }).eq('statut', 'en_cours'),
      supabaseAdmin.from('sessions').select('id', { count: 'exact', head: true }).eq('statut', 'terminee'),
    ])

    const sessionsEnCours = sessionsEnCoursRes.status === 'fulfilled' ? sessionsEnCoursRes.value : { count: 0, error: null }
    const sessionsTerminees = sessionsTermineesRes.status === 'fulfilled' ? sessionsTermineesRes.value : { count: 0, error: null }

    if (sessionsEnCours.error) console.error('Erreur sessions en cours:', sessionsEnCours.error)
    if (sessionsTerminees.error) console.error('Erreur sessions terminées:', sessionsTerminees.error)

    // Sessions à venir (3 prochaines formations non terminées)
    const dateMaintenant = new Date()
    dateMaintenant.setSeconds(dateMaintenant.getSeconds() - 1) // Inclure les sessions qui viennent de commencer

    const { data: sessionsAVenir, error: sessionsError } = await supabaseAdmin
      .from('sessions')
      .select(`
        id,
        date,
        client,
        adresse,
        places_disponibles,
        places_max,
        modules (
          titre,
          code
        )
      `)
      .in('statut', ['planifiee', 'en_cours']) // Inclure les sessions planifiées et en cours
      .gte('date', dateMaintenant.toISOString()) // Seulement les sessions futures ou en cours
      .order('date', { ascending: true })
      .limit(3) // Limiter à 3 sessions

    if (sessionsError) {
      console.error('Erreur récupération sessions à venir:', sessionsError)
    }

    // S'assurer qu'on retourne toujours un tableau, même en cas d'erreur
    const sessionsAVenirSafe = sessionsAVenir || []

    // Alertes recyclage (2 mois avant expiration)
    const dateDans2Mois = new Date()
    dateDans2Mois.setMonth(dateDans2Mois.getMonth() + 2)

    const { data: alertesRecyclage, error: alertesError } = await supabaseAdmin
      .from('inscriptions')
      .select(`
        id,
        date_fin_validite,
        stagiaires (
          nom,
          prenom
        ),
        sessions (
          modules (
            titre,
            code
          )
        )
      `)
      .not('date_fin_validite', 'is', null)
      .lte('date_fin_validite', dateDans2Mois.toISOString())
      .gte('date_fin_validite', new Date().toISOString())
      .order('date_fin_validite', { ascending: true })

    if (alertesError) {
      console.error('Erreur récupération alertes recyclage:', alertesError)
    }

    const response = NextResponse.json({
      stats: {
        stagiaires: stagiaires.count || 0,
        modulesActifs: modules.count || 0,
        sessionsPlanifiees: sessions.count || 0,
        inscriptions: inscriptions.count || 0,
        sessionsEnCours: sessionsEnCours.count || 0,
        sessionsTerminees: sessionsTerminees.count || 0,
      },
      sessionsAVenir: sessionsAVenirSafe,
      alertesRecyclage: alertesRecyclage || [],
    })
    
    // Désactiver le cache pour toujours avoir les données à jour
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
    response.headers.set('Pragma', 'no-cache')
    response.headers.set('Expires', '0')
    
    return response
  } catch (error) {
    console.error('Erreur API Dashboard:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la récupération des données' },
      { status: 500 }
    )
  }
}
