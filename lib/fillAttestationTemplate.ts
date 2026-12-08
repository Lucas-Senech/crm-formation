import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, StandardFonts, PDFFont, PDFPage } from 'pdf-lib'
import type { AttestationData, AttestationFieldPosition, AttestationPositions } from './attestationPositions'
import { DEFAULT_ATTESTATION_POSITIONS, getAttestationOptionalText } from './attestationPositions'
import { drawPdfTextSafely } from './pdfSafeText'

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
    drawPdfTextSafely(page, line, {
      x: position.x,
      y: toPdfY(y, fontSize),
      size: fontSize,
      font: activeFont,
      fontFallback: fontOverride && activeFont !== fontOverride ? fontOverride : undefined,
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
  const unicodeFont = options.playfairFontBytes
    ? await pdfDoc.embedFont(options.playfairFontBytes)
    : undefined
  const bodyFont = unicodeFont ?? font
  const titleFont = unicodeFont ?? fontBold
  const stagiaireFont = unicodeFont ?? fontBold

  const formationLabel = data.moduleCode
    ? `${data.moduleTitre} (${data.moduleCode})`
    : data.moduleTitre

  const stagiaireName = `${data.stagiairePrenom} ${data.stagiaireNom}`.trim()
  const formateurName = [data.formateurPrenom, data.formateurNom].filter(Boolean).join(' ').trim()

  drawField(page, stagiaireName, positions.stagiaire, bodyFont, titleFont, stagiaireFont)
  drawField(page, formationLabel, positions.formation, bodyFont, titleFont)
  drawField(page, data.dateSession, positions.dateSession, bodyFont, titleFont)
  drawField(page, data.adresse, positions.adresse, bodyFont, titleFont)
  drawField(page, data.client, positions.client, bodyFont, titleFont)
  if (formateurName) {
    // Keep the full name on the template's line between "M." and the comma.
    const position = positions.formateur
    const formateurFont = position.bold ? titleFont : bodyFont
    const baseSize = position.fontSize ?? 12
    const textWidth = formateurFont.widthOfTextAtSize(formateurName, baseSize)
    const fittedSize = position.maxWidth && textWidth > position.maxWidth
      ? baseSize * position.maxWidth / textWidth
      : baseSize
    drawPdfTextSafely(page, formateurName, {
      x: position.x,
      y: toPdfY(position.y, baseSize),
      size: fittedSize,
      font: formateurFont,
    })
  }
  const stagiaireFonction = getAttestationOptionalText(data.stagiaireFonction)
  if (stagiaireFonction) {
    drawField(
      page,
      `Fonction : ${stagiaireFonction}`,
      positions.fonction,
      bodyFont,
      titleFont
    )
  }
  const stagiaireNotes = getAttestationOptionalText(data.stagiaireNotes)
  if (stagiaireNotes) {
    drawField(page, stagiaireNotes, positions.notes, bodyFont, titleFont)
  }
  drawField(page, data.dateDelivrance, positions.dateDelivrance, bodyFont, titleFont)

  return pdfDoc.save()
}
