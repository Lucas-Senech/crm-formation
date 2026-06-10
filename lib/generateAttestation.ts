import fs from 'fs'
import path from 'path'
import { fillAttestationTemplate } from './fillAttestationTemplate'
import {
  AttestationData,
  AttestationPositions,
  DEFAULT_ATTESTATION_POSITIONS,
  mergeAttestationPositions,
} from './attestationPositions'

export type { AttestationData } from './attestationPositions'

const TEMPLATE_PATH = path.join(process.cwd(), 'public/templates/attestation_template.pdf')
const POSITIONS_PATH = path.join(process.cwd(), 'public/templates/attestation-positions.json')
const PLAYFAIR_FONT_PATH = path.join(process.cwd(), 'public/fonts/PlayfairDisplay-Bold.ttf')

function loadPlayfairFontBytes(): Uint8Array | undefined {
  try {
    if (fs.existsSync(PLAYFAIR_FONT_PATH)) {
      return fs.readFileSync(PLAYFAIR_FONT_PATH)
    }
  } catch (error) {
    console.error('Erreur lecture Playfair Display:', error)
  }
  return undefined
}

export function loadAttestationPositions(): AttestationPositions {
  try {
    if (fs.existsSync(POSITIONS_PATH)) {
      const saved = JSON.parse(fs.readFileSync(POSITIONS_PATH, 'utf8')) as Partial<AttestationPositions>
      return mergeAttestationPositions(saved)
    }
  } catch (error) {
    console.error('Erreur lecture attestation-positions.json:', error)
  }
  return DEFAULT_ATTESTATION_POSITIONS
}

export async function generateAttestationPDF(data: AttestationData): Promise<Uint8Array> {
  const templateBytes = fs.readFileSync(TEMPLATE_PATH)
  const positions = loadAttestationPositions()
  const playfairFontBytes = loadPlayfairFontBytes()
  return fillAttestationTemplate(templateBytes, data, positions, { playfairFontBytes })
}
