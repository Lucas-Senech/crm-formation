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

const parisLocalFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: PARIS,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function parisLocalString(ms: number): string {
  const parts = parisLocalFormatter.formatToParts(new Date(ms))
  const y = parts.find((p) => p.type === 'year')!.value
  const m = parts.find((p) => p.type === 'month')!.value
  const d = parts.find((p) => p.type === 'day')!.value
  const h = parts.find((p) => p.type === 'hour')!.value
  const min = parts.find((p) => p.type === 'minute')!.value
  return `${y}-${m}-${d}T${h}:${min}`
}

/**
 * Interprète YYYY-MM-DDTHH:mm comme date/heure à Paris et renvoie un ISO UTC pour la BDD.
 */
export function datetimeLocalParisToIso(localValue: string): string {
  const match = localValue.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/)
  if (!match) {
    const d = new Date(localValue)
    return Number.isNaN(d.getTime()) ? localValue : d.toISOString()
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const target = `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}`

  let lo = Date.UTC(year, month - 1, day - 1, 0, 0)
  let hi = Date.UTC(year, month - 1, day + 2, 0, 0)

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2)
    const current = parisLocalString(mid)
    if (current === target) return new Date(mid).toISOString()
    if (current < target) lo = mid + 60_000
    else hi = mid - 60_000
  }

  const fallback = new Date(localValue)
  return Number.isNaN(fallback.getTime()) ? localValue : fallback.toISOString()
}

/** Date longue à Paris pour attestations (ex. « 8 mai 2026 »). */
export function formatSessionDateLongParis(isoDate: string | Date | null | undefined): string {
  if (isoDate == null || isoDate === '') return '—'
  const d = typeof isoDate === 'string' ? new Date(isoDate) : isoDate
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: PARIS,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d)
}

/** Heure à Paris (ex. « 16h15 »). */
export function formatHeureParis(isoDate: string | Date | null | undefined): string {
  if (isoDate == null || isoDate === '') return ''
  const d = typeof isoDate === 'string' ? new Date(isoDate) : isoDate
  if (Number.isNaN(d.getTime())) return ''
  const parts = new Intl.DateTimeFormat('fr-FR', {
    timeZone: PARIS,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d)
  const h = parts.find((p) => p.type === 'hour')?.value ?? '00'
  const min = parts.find((p) => p.type === 'minute')?.value ?? '00'
  return `${h}h${min}`
}
