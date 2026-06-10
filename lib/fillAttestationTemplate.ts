import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, StandardFonts, rgb, PDFFont, PDFPage } from 'pdf-lib'
import type { AttestationData, AttestationFieldPosition, AttestationPositions } from './attestationPositions'
import { DEFAULT_ATTESTATION_POSITIONS, getAttestationOptionalText } from './attestationPositions'

const PAGE_HEIGHT = 595.5

function toPdfY(yFromTop: number, fontSize: number): number {
  return PAGE_HEIGHT - yFromTop - fontSize * 0.35
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    const width = font.widthOfTextAtSize(candidate, fontSize)
    if (width > maxWidth && current) {
      lines.push(current)
      current = word
    } else {
      current = candidate
    }
  }

  if (current) lines.push(current)
  return lines.length > 0 ? lines : ['']
}

function drawField(
  page: PDFPage,
  text: string,
  position: AttestationFieldPosition,
  font: PDFFont,
  fontBold: PDFFont,
  fontOverride?: PDFFont
) {
  if (!text.trim()) return

  const fontSize = position.fontSize ?? 12
  const activeFont = fontOverride ?? (position.bold ? fontBold : font)
  const lines = position.maxWidth
    ? wrapText(text.trim(), activeFont, fontSize, position.maxWidth)
    : [text.trim()]

  let y = position.y
  for (const line of lines) {
    page.drawText(line, {
      x: position.x,
      y: toPdfY(y, fontSize),
      size: fontSize,
      font: activeFont,
      color: rgb(0, 0, 0),
    })
    y += fontSize + 4
  }
}

export interface FillAttestationOptions {
  playfairFontBytes?: Uint8Array
}

export async function fillAttestationTemplate(
  templateBytes: ArrayBuffer | Uint8Array,
  data: AttestationData,
  positions: AttestationPositions = DEFAULT_ATTESTATION_POSITIONS,
  options: FillAttestationOptions = {}
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(templateBytes)
  pdfDoc.registerFontkit(fontkit)
  const page = pdfDoc.getPages()[0]
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const stagiaireFont = options.playfairFontBytes
    ? await pdfDoc.embedFont(options.playfairFontBytes)
    : fontBold

  const formationLabel = data.moduleCode
    ? `${data.moduleTitre} (${data.moduleCode})`
    : data.moduleTitre

  const stagiaireName = `${data.stagiairePrenom} ${data.stagiaireNom}`.trim()
  const formateurName = [data.formateurPrenom, data.formateurNom].filter(Boolean).join(' ').trim()

  drawField(page, stagiaireName, positions.stagiaire, font, fontBold, stagiaireFont)
  drawField(page, formationLabel, positions.formation, font, fontBold)
  drawField(page, data.dateSession, positions.dateSession, font, fontBold)
  drawField(page, data.adresse, positions.adresse, font, fontBold)
  drawField(page, data.client, positions.client, font, fontBold)
  if (formateurName) {
    drawField(page, formateurName, positions.formateur, font, fontBold)
  }
  const stagiaireFonction = getAttestationOptionalText(data.stagiaireFonction)
  if (stagiaireFonction) {
    drawField(
      page,
      `Fonction : ${stagiaireFonction}`,
      positions.fonction,
      font,
      fontBold
    )
  }
  const stagiaireNotes = getAttestationOptionalText(data.stagiaireNotes)
  if (stagiaireNotes) {
    drawField(page, stagiaireNotes, positions.notes, font, fontBold)
  }
  drawField(page, data.dateDelivrance, positions.dateDelivrance, font, fontBold)

  return pdfDoc.save()
}
