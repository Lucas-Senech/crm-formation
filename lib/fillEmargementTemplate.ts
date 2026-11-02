import { PDFDocument, StandardFonts, rgb, PDFFont, PDFPage } from 'pdf-lib'
import type {
  EmargementData,
  EmargementFieldPosition,
  EmargementPositions,
} from './emargementPositions'
import { DEFAULT_EMARGEMENT_POSITIONS } from './emargementPositions'

const PAGE_HEIGHT = 841.92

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
  position: EmargementFieldPosition,
  font: PDFFont,
  fontBold: PDFFont
) {
  if (!text.trim()) return

  const fontSize = position.fontSize ?? 11
  const activeFont = position.bold ? fontBold : font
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

export async function fillEmargementTemplate(
  templateBytes: ArrayBuffer | Uint8Array,
  data: EmargementData,
  positions: EmargementPositions = DEFAULT_EMARGEMENT_POSITIONS
): Promise<Uint8Array> {
  const templateDoc = await PDFDocument.load(templateBytes)
  const pdfDoc = await PDFDocument.create()
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

  const formationLabel = data.moduleCode
    ? `${data.moduleTitre} (${data.moduleCode})`
    : data.moduleTitre

  const formateurName = [data.formateurPrenom, data.formateurNom].filter(Boolean).join(' ').trim()
  const tableFontSize = positions.table.fontSize ?? 11
  const maxRows = Math.max(
    1,
    Math.floor((positions.formateur.y - positions.table.startY) / positions.table.rowHeight)
  )
  const pageCount = Math.max(1, Math.ceil(data.stagiaires.length / maxRows))
  const templatePageIndexes = Array.from({ length: pageCount }, () => 0)
  const pages = await pdfDoc.copyPages(templateDoc, templatePageIndexes)

  pages.forEach((page, pageIndex) => {
    pdfDoc.addPage(page)

    drawField(page, formationLabel, positions.formation, font, fontBold)
    drawField(page, data.duree, positions.duree, font, fontBold)
    drawField(page, data.client, positions.client, font, fontBold)
    drawField(page, data.adresse, positions.adresse, font, fontBold)
    drawField(page, data.date, positions.date, font, fontBold)
    if (data.horaire) {
      drawField(page, data.horaire, positions.horaire, font, fontBold)
    }

    const firstStagiaireIndex = pageIndex * maxRows
    data.stagiaires
      .slice(firstStagiaireIndex, firstStagiaireIndex + maxRows)
      .forEach((stagiaire, index) => {
        const y = positions.table.startY + index * positions.table.rowHeight
        page.drawText(stagiaire.nom, {
          x: positions.table.nom.x,
          y: toPdfY(y, tableFontSize),
          size: tableFontSize,
          font,
          color: rgb(0, 0, 0),
        })
        page.drawText(stagiaire.prenom, {
          x: positions.table.prenom.x,
          y: toPdfY(y, tableFontSize),
          size: tableFontSize,
          font,
          color: rgb(0, 0, 0),
        })
      })

    if (formateurName) {
      drawField(page, formateurName, positions.formateur, font, fontBold)
    }
  })

  if (pages.length === 0) {
    throw new Error("Le modèle de feuille d'émargement ne contient aucune page")
  }

  return pdfDoc.save()
}
