export const SESSION_MAX_PLACES = 20
export const SESSION_DEFAULT_PLACES = 20

export const INSCRIPTION_STATUTS_OCCUPANTS = ['inscrit', 'confirme'] as const

export function clampSessionPlaces(places: number | null | undefined): number {
  const value = places ?? SESSION_DEFAULT_PLACES
  return Math.min(SESSION_MAX_PLACES, Math.max(1, value))
}

export function countOccupiedInscriptions(
  inscriptions: Array<{ statut?: string }> | null | undefined
): number {
  if (!inscriptions?.length) return 0
  return inscriptions.filter(
    (inscription) =>
      !inscription.statut ||
      INSCRIPTION_STATUTS_OCCUPANTS.includes(
        inscription.statut as (typeof INSCRIPTION_STATUTS_OCCUPANTS)[number]
      )
  ).length
}

export function getPlacesRestantes(session: {
  places_max?: number
  places_disponibles?: number
  inscriptions?: Array<{ statut?: string }> | null
}): number {
  const placesMax = clampSessionPlaces(session.places_max)
  if (session.inscriptions) {
    return Math.max(0, placesMax - countOccupiedInscriptions(session.inscriptions))
  }
  return Math.max(0, session.places_disponibles ?? placesMax)
}

export function normalizeSessionPlaces<
  T extends {
    places_max: number
    places_disponibles: number
    inscriptions?: unknown[] | null
  },
>(session: T): T {
  const places_max = clampSessionPlaces(session.places_max)
  const inscriptionsCount = session.inscriptions?.length ?? 0
  const enrolledCount =
    inscriptionsCount > 0
      ? inscriptionsCount
      : Math.max(0, session.places_max - session.places_disponibles)

  return {
    ...session,
    places_max,
    places_disponibles: Math.max(0, places_max - enrolledCount),
  }
}
