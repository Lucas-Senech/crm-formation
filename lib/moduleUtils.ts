import { addMinutes } from 'date-fns'
import { formatHeureParis } from './sessionDateParis'

/** La durée en base est toujours stockée en minutes. */
export function formatSessionHoraire(
  sessionDate: string | Date,
  dureeMinutes: number | null | undefined
): string {
  const startLabel = formatHeureParis(sessionDate)
  if (!startLabel) return ''

  if (!dureeMinutes) return startLabel

  const start = new Date(sessionDate)
  if (Number.isNaN(start.getTime())) return startLabel

  const end = addMinutes(start, dureeMinutes)
  return `${startLabel} - ${formatHeureParis(end)}`
}

export function formatModuleDuree(  dureeMinutes: number | null | undefined,
  dureeUnite?: string | null
): string {
  if (!dureeMinutes) return 'Non spécifiée'

  if (dureeUnite === 'heures') {
    const hours = dureeMinutes / 60
    const displayHours = Number.isInteger(hours) ? hours : parseFloat(hours.toFixed(1))
    return `${displayHours} heure${displayHours > 1 ? 's' : ''}`
  }

  if (dureeMinutes >= 60 && dureeMinutes % 60 === 0) {
    const hours = dureeMinutes / 60
    return `${hours} heure${hours > 1 ? 's' : ''}`
  }

  return `${dureeMinutes} minute${dureeMinutes > 1 ? 's' : ''}`
}

/** Format court pour l'interface (ex. 2h, 1.5h, 45min). */
export function formatModuleDureeShort(
  dureeMinutes: number | null | undefined,
  dureeUnite?: string | null
): string {
  if (!dureeMinutes) return ''

  if (dureeUnite === 'heures' || (dureeMinutes >= 60 && dureeMinutes % 60 === 0)) {
    const hours = dureeMinutes / 60
    return Number.isInteger(hours) ? `${hours}h` : `${parseFloat(hours.toFixed(1))}h`
  }

  return `${dureeMinutes}min`
}
