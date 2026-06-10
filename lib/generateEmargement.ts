import fs from 'fs'
import path from 'path'
import { fillEmargementTemplate } from './fillEmargementTemplate'
import {
  EmargementData,
  EmargementPositions,
  DEFAULT_EMARGEMENT_POSITIONS,
  mergeEmargementPositions,
} from './emargementPositions'

export type { EmargementData } from './emargementPositions'

const TEMPLATE_PATH = path.join(process.cwd(), 'public/templates/emargement_template.pdf')
const POSITIONS_PATH = path.join(process.cwd(), 'public/templates/emargement-positions.json')

export function loadEmargementPositions(): EmargementPositions {
  try {
    if (fs.existsSync(POSITIONS_PATH)) {
      const saved = JSON.parse(fs.readFileSync(POSITIONS_PATH, 'utf8')) as Partial<EmargementPositions>
      return mergeEmargementPositions(saved)
    }
  } catch (error) {
    console.error('Erreur lecture emargement-positions.json:', error)
  }
  return DEFAULT_EMARGEMENT_POSITIONS
}

export async function generateEmargementPDF(data: EmargementData): Promise<Uint8Array> {
  const templateBytes = fs.readFileSync(TEMPLATE_PATH)
  const positions = loadEmargementPositions()
  return fillEmargementTemplate(templateBytes, data, positions)
}
