import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage } from 'pdf-lib'
import path from 'path'
import fs from 'fs'

export interface DossierCoverOpts {
  width: number
  height: number
  client: string
  formationLine: string
  dateLine: string
  adresse: string
  countAttestations: number
}

const RINGENWALD_RED = rgb(232 / 255, 0, 0)
const TEXT_DARK = rgb(0.16, 0.17, 0.2)
const TEXT_MUTED = rgb(0.4, 0.42, 0.45)
const PANEL = rgb(0.96, 0.97, 0.99)
const PANEL_BORDER = rgb(0.88, 0.9, 0.93)
const LINE_GRAY = rgb(0.75, 0.76, 0.78)

const M_X = 52

/**
 * PNG haute résolution (ex. 800 px de large) pour un rendu net à l’écran / à l’impression.
 * Tu peux aussi remplacer ce fichier par un PNG exporté depuis la charte (même nom).
 * Régénération depuis le SVG : scripts/regenerate-dossier-logo.cjs
 */
const LOGO_PNG = 'logo-ringenwald-dossier.png'
/** Largeur d’affichage dans le PDF (points) — l’image est sous-échantillonnée depuis un PNG plus grand. */
const LOGO_DISPLAY_W = 150

async function embedLogo(doc: PDFDocument): Promise<{
  image: PDFImage
  targetW: number
  targetH: number
} | null> {
  const pngPath = path.join(process.cwd(), 'public', LOGO_PNG)
  if (!fs.existsSync(pngPath)) return null
  try {
    const pngBytes = fs.readFileSync(pngPath)
    const image = await doc.embedPng(pngBytes)
    const targetW = LOGO_DISPLAY_W
    const targetH = (image.height * targetW) / image.width
    return { image, targetW, targetH }
  } catch {
    return null
  }
}

function wrapLines(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string[] {
  const words = String(text || '—').split(/\s+/).filter(Boolean)
  if (words.length === 0) return ['—']
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const trial = cur ? `${cur} ${w}` : w
    if (font.widthOfTextAtSize(trial, size) <= maxWidth) cur = trial
    else {
      if (cur) lines.push(cur)
      cur = w
    }
  }
  if (cur) lines.push(cur)
  return lines
}

/** Page de garde du dossier — fond clair, logo Ringenwald à droite. */
export async function buildDossierAttestationsCover(opts: DossierCoverOpts): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const page = doc.addPage([opts.width, opts.height])
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold)
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const fontOblique = await doc.embedFont(StandardFonts.HelveticaOblique)

  const w = opts.width
  const h = opts.height

  const titleText = 'Attestations de Formations'
  const titleSize = 22
  page.drawText(titleText, {
    x: M_X,
    y: h - 48,
    size: titleSize,
    font: fontBold,
    color: TEXT_DARK,
  })

  const GAP_LOGO_TO_LINE = 20
  const GAP_LINE_TO_PANELS = 28
  const TOP_PADDING = 36

  const logo = await embedLogo(doc)

  let lineY = h - 72
  let contentTop = h - 98

  if (logo) {
    const logoX = w - M_X - logo.targetW
    const logoY = h - TOP_PADDING - logo.targetH
    page.drawImage(logo.image, {
      x: logoX,
      y: logoY,
      width: logo.targetW,
      height: logo.targetH,
    })
    lineY = logoY - GAP_LOGO_TO_LINE
    contentTop = lineY - GAP_LINE_TO_PANELS
  }

  page.drawLine({
    start: { x: M_X, y: lineY },
    end: { x: w - M_X, y: lineY },
    thickness: 0.9,
    color: LINE_GRAY,
  })
  const maxTextW = w - M_X * 2 - 24

  const rows: Array<{ label: string; value: string }> = [
    { label: 'Client', value: opts.client || '—' },
    { label: 'Formation', value: opts.formationLine || '—' },
    { label: 'Date de session', value: opts.dateLine || '—' },
    { label: 'Lieu', value: opts.adresse || '—' },
    { label: 'Nombre d’attestations', value: String(opts.countAttestations) },
  ]

  let y = contentTop
  const rowGap = 6
  const labelSize = 9
  const valueSize = 11
  const blockPadX = 14
  const blockPadY = 12
  const stripeW = 4

  for (const { label, value } of rows) {
    const valueLines = wrapLines(value, font, valueSize, maxTextW - blockPadX * 2 - stripeW)
    const blockH = blockPadY * 2 + 14 + valueLines.length * (valueSize + 3)

    page.drawRectangle({
      x: M_X,
      y: y - blockH,
      width: w - M_X * 2,
      height: blockH,
      color: PANEL,
      borderColor: PANEL_BORDER,
      borderWidth: 0.6,
    })
    page.drawRectangle({
      x: M_X,
      y: y - blockH,
      width: stripeW,
      height: blockH,
      color: RINGENWALD_RED,
    })

    const innerX = M_X + stripeW + blockPadX
    page.drawText(label.toUpperCase(), {
      x: innerX,
      y: y - blockPadY - 12,
      size: labelSize,
      font: fontBold,
      color: RINGENWALD_RED,
    })

    let lineYInner = y - blockPadY - 12 - 18
    for (const vl of valueLines) {
      page.drawText(vl, {
        x: innerX,
        y: lineYInner,
        size: valueSize,
        font: fontBold,
        color: TEXT_DARK,
      })
      lineYInner -= valueSize + 4
    }

    y -= blockH + rowGap
  }

  const footY = 52
  page.drawLine({
    start: { x: M_X, y: footY + 22 },
    end: { x: w - M_X, y: footY + 22 },
    thickness: 0.7,
    color: LINE_GRAY,
  })

  page.drawText(
    'Les pages suivantes regroupent les attestations individuelles, classées par ordre alphabétique.',
    { x: M_X, y: footY + 6, size: 9, font: fontOblique, color: TEXT_MUTED }
  )

  return doc.save()
}
