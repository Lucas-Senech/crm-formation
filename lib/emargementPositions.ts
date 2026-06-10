export interface EmargementFieldPosition {
  x: number
  y: number
  fontSize?: number
  maxWidth?: number
  bold?: boolean
}

export interface EmargementTablePositions {
  startY: number
  rowHeight: number
  fontSize?: number
  nom: { x: number }
  prenom: { x: number }
}

export interface EmargementPositions {
  formation: EmargementFieldPosition
  duree: EmargementFieldPosition
  client: EmargementFieldPosition
  adresse: EmargementFieldPosition
  date: EmargementFieldPosition
  horaire: EmargementFieldPosition
  formateur: EmargementFieldPosition
  table: EmargementTablePositions
}

export interface EmargementStagiaire {
  nom: string
  prenom: string
}

export interface EmargementData {
  moduleTitre: string
  moduleCode: string
  duree: string
  client: string
  adresse: string
  date: string
  horaire: string
  formateurPrenom?: string
  formateurNom?: string
  stagiaires: EmargementStagiaire[]
}

export const DEFAULT_EMARGEMENT_POSITIONS: EmargementPositions = {
  formation: { x: 70, y: 92, fontSize: 11, maxWidth: 500 },
  duree: { x: 55, y: 112, fontSize: 11 },
  client: { x: 55, y: 132, fontSize: 11, maxWidth: 480 },
  adresse: { x: 65, y: 150, fontSize: 11, maxWidth: 480 },
  date: { x: 80, y: 248, fontSize: 11 },
  horaire: { x: 80, y: 268, fontSize: 11 },
  formateur: { x: 135, y: 810, fontSize: 11, maxWidth: 150 },
  table: {
    startY: 355,
    rowHeight: 25,
    fontSize: 11,
    nom: { x: 101 },
    prenom: { x: 262 },
  },
}

export function mergeEmargementPositions(
  saved: Partial<EmargementPositions> | null | undefined
): EmargementPositions {
  if (!saved) return DEFAULT_EMARGEMENT_POSITIONS

  return {
    formation: { ...DEFAULT_EMARGEMENT_POSITIONS.formation, ...saved.formation },
    duree: { ...DEFAULT_EMARGEMENT_POSITIONS.duree, ...saved.duree },
    client: { ...DEFAULT_EMARGEMENT_POSITIONS.client, ...saved.client },
    adresse: { ...DEFAULT_EMARGEMENT_POSITIONS.adresse, ...saved.adresse },
    date: { ...DEFAULT_EMARGEMENT_POSITIONS.date, ...saved.date },
    horaire: { ...DEFAULT_EMARGEMENT_POSITIONS.horaire, ...saved.horaire },
    formateur: { ...DEFAULT_EMARGEMENT_POSITIONS.formateur, ...saved.formateur },
    table: {
      ...DEFAULT_EMARGEMENT_POSITIONS.table,
      ...saved.table,
      nom: { ...DEFAULT_EMARGEMENT_POSITIONS.table.nom, ...saved.table?.nom },
      prenom: { ...DEFAULT_EMARGEMENT_POSITIONS.table.prenom, ...saved.table?.prenom },
    },
  }
}

export const SAMPLE_EMARGEMENT_DATA: EmargementData = {
  moduleTitre: 'Équipier de Première Intervention',
  moduleCode: 'EPI-100',
  duree: '7 heures',
  client: 'ANTENNE ZONALE STRASBOURG DIRECTION DE LA POLICE NATIONALE EST',
  adresse: '14 RUE DU MARECHAL JUIN 67000 STRASBOURG',
  date: '15 juin 2026',
  horaire: '13h30 - 15h30',
  formateurPrenom: 'Cyrille',
  formateurNom: 'Moneta',
  stagiaires: [
    { nom: 'DUPONT', prenom: 'Jean' },
    { nom: 'MARTIN', prenom: 'Sophie' },
    { nom: 'BERNARD', prenom: 'Luc' },
    { nom: 'PETIT', prenom: 'Marie' },
  ],
}
