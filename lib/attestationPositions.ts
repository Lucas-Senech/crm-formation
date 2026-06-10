const ATTESTATION_PLACEHOLDER_VALUES = new Set([
  '-',
  '—',
  '–',
  'n/a',
  'na',
  'non specifie',
  'aucun',
  'aucune',
])

function normalizeAttestationText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim()
}

/** Retourne le texte s'il est renseigné, sinon undefined (placeholders exclus). */
export function getAttestationOptionalText(value?: string | null): string | undefined {
  const trimmed = value?.trim()
  if (!trimmed) return undefined
  if (ATTESTATION_PLACEHOLDER_VALUES.has(normalizeAttestationText(trimmed))) return undefined
  return trimmed
}

export interface AttestationData {
  stagiaireNom: string
  stagiairePrenom: string
  moduleTitre: string
  moduleCode: string
  dateSession: string
  adresse: string
  client: string
  formateurPrenom?: string
  formateurNom?: string
  stagiaireFonction?: string
  stagiaireNotes?: string
  dateDelivrance: string
}

export interface AttestationFieldPosition {
  x: number
  y: number
  fontSize?: number
  maxWidth?: number
  bold?: boolean
}

export interface AttestationPositions {
  stagiaire: AttestationFieldPosition
  formation: AttestationFieldPosition
  dateSession: AttestationFieldPosition
  adresse: AttestationFieldPosition
  client: AttestationFieldPosition
  formateur: AttestationFieldPosition
  fonction: AttestationFieldPosition
  notes: AttestationFieldPosition
  dateDelivrance: AttestationFieldPosition
}

export const DEFAULT_ATTESTATION_POSITIONS: AttestationPositions = {
  stagiaire: { x: 77, y: 265, fontSize: 13, bold: true },
  formation: { x: 210, y: 245, fontSize: 12, maxWidth: 520 },
  dateSession: { x: 155, y: 264, fontSize: 12 },
  adresse: { x: 330, y: 284, fontSize: 12, maxWidth: 480 },
  client: { x: 205, y: 303, fontSize: 12, maxWidth: 520 },
  formateur: { x: 325, y: 323, fontSize: 12, maxWidth: 95 },
  fonction: { x: 77, y: 348, fontSize: 12, maxWidth: 650 },
  notes: { x: 77, y: 368, fontSize: 12, maxWidth: 650 },
  dateDelivrance: { x: 600, y: 460, fontSize: 12 },
}

export function mergeAttestationPositions(
  saved: Partial<AttestationPositions> | null | undefined
): AttestationPositions {
  if (!saved) return DEFAULT_ATTESTATION_POSITIONS

  return (Object.keys(DEFAULT_ATTESTATION_POSITIONS) as Array<keyof AttestationPositions>).reduce(
    (merged, key) => ({
      ...merged,
      [key]: { ...DEFAULT_ATTESTATION_POSITIONS[key], ...saved[key] },
    }),
    {} as AttestationPositions
  )
}

export const SAMPLE_ATTESTATION_DATA = {
  stagiaireNom: 'DUPONT',
  stagiairePrenom: 'Jean',
  moduleTitre: 'Équipier de Première Intervention',
  moduleCode: 'EPI-100',
  dateSession: '15 juin 2026',
  adresse: '14 RUE DU MARECHAL JUIN 67000 STRASBOURG',
  client: 'ANTENNE ZONALE STRASBOURG DIRECTION DE LA POLICE NATIONALE EST',
  formateurPrenom: 'Cyrille',
  formateurNom: 'Moneta',
  stagiaireFonction: 'Agent de sécurité incendie',
  stagiaireNotes: 'Formation réalisée dans le cadre du recyclage annuel.',
  dateDelivrance: '10 juin 2026',
}
