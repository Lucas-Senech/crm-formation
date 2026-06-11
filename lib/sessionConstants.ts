export const SESSION_MAX_PLACES = 20
export const SESSION_DEFAULT_PLACES = 12

export function clampSessionPlaces(places: number | null | undefined): number {
  const value = places ?? SESSION_DEFAULT_PLACES
  return Math.min(SESSION_MAX_PLACES, Math.max(1, value))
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
