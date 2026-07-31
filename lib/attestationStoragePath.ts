const PARIS = 'Europe/Paris'

/** Segments de chemin Storage : ASCII, tirets, longueur limitée. */
export function slugifyStorageSegment(value: string, maxLen = 48): string {
  const slug = value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)

  return slug || 'sans-libelle'
}

export function formatSessionDateFolderParis(isoDate: string): { year: string; date: string } {
  const d = new Date(isoDate)
  if (Number.isNaN(d.getTime())) {
    const now = new Date()
    const y = String(now.getFullYear())
    return { year: y, date: y + '-01-01' }
  }

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: PARIS,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d)

  const year = parts.find((p) => p.type === 'year')?.value ?? '0000'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'

  return { year, date: `${year}-${month}-${day}` }
}

export interface AttestationStoragePathInput {
  inscriptionId: string
  sessionDate: string
  moduleCode?: string | null
  client?: string | null
  entreprise?: string | null
  stagiairePrenom: string
  stagiaireNom: string
}

/**
 * Chemin Storage pour une attestation :
 * `{année}/{date}_{module}_{client}/{entreprise}/{Prénom-NOM_id}.pdf`
 *
 * Exemple :
 * `2026/2026-07-24_EPI-100_LABORATOIRES-DIEPHEZ/LABORATOIRES-DIEPHEZ/Martin-Jean_a1b2c3d4.pdf`
 */
export function buildAttestationStorageKey(input: AttestationStoragePathInput): string {
  const { year, date } = formatSessionDateFolderParis(input.sessionDate)
  const moduleCode = slugifyStorageSegment(input.moduleCode || 'FORMATION', 24)
  const clientSlug = slugifyStorageSegment(input.client || 'Client', 40)
  const sessionFolder = `${date}_${moduleCode}_${clientSlug}`
  const groupeSlug = slugifyStorageSegment(
    input.entreprise?.trim() || input.client || 'Employes',
    40
  )
  const prenom = slugifyStorageSegment(input.stagiairePrenom, 24)
  const nom = slugifyStorageSegment(input.stagiaireNom, 24)
  const shortId = input.inscriptionId.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 8)
  const fileName = `${prenom}-${nom}_${shortId}.pdf`

  return `${year}/${sessionFolder}/${groupeSlug}/${fileName}`
}

export const ATTESTATION_STORAGE_LAYOUT_DOC =
  'Attestations : {année}/{date}_{module}_{client}/{entreprise}/{Prénom-NOM_id}.pdf'
