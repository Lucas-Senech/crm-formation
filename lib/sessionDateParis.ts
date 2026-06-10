const PARIS = 'Europe/Paris'

/**
 * Date + heure affichées comme en France (fuseau Paris), ex. « 15 mars 2025 à 14 h 30 »
 * ou sans heure si minuit à Paris.
 */
export function formatSessionDateTimeLineParis(isoDate: string | Date | null | undefined): string {
  if (isoDate == null || isoDate === '') return '—'
  const d = typeof isoDate === 'string' ? new Date(isoDate) : isoDate
  if (Number.isNaN(d.getTime())) return '—'

  const parts = new Intl.DateTimeFormat('fr-FR', {
    timeZone: PARIS,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d)
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00'
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00'
  const isMidnight = hour === '00' && minute === '00'

  const dateOnly = new Intl.DateTimeFormat('fr-FR', {
    timeZone: PARIS,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d)

  if (isMidnight) return dateOnly

  const timeStr = new Intl.DateTimeFormat('fr-FR', {
    timeZone: PARIS,
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)

  return `${dateOnly} à ${timeStr}`
}

/** Date calendaire à Paris au format JJ/MM/AAAA (attestations, émargement jsPDF). */
export function formatSessionDateShortParis(isoDate: string | Date | null | undefined): string {
  if (isoDate == null || isoDate === '') return '—'
  const d = typeof isoDate === 'string' ? new Date(isoDate) : isoDate
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: PARIS,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d)
}

/**
 * Valeur pour <input type="datetime-local"> : composantes date/heure vues à Paris
 * (cohérent avec la sauvegarde en UTC via toISOString() côté client).
 */
export function sessionDateToDatetimeLocalValue(isoDate: string | null | undefined): string {
  if (!isoDate) return ''
  const d = new Date(isoDate)
  if (Number.isNaN(d.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: PARIS,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d)
  const y = parts.find((p) => p.type === 'year')?.value
  const m = parts.find((p) => p.type === 'month')?.value
  const day = parts.find((p) => p.type === 'day')?.value
  const h = parts.find((p) => p.type === 'hour')?.value
  const min = parts.find((p) => p.type === 'minute')?.value
  if (!y || !m || !day || h == null || min == null) return ''
  return `${y}-${m}-${day}T${h.padStart(2, '0')}:${min.padStart(2, '0')}`
}
