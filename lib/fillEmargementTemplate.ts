import { PDFDocument, StandardFonts } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import path from 'path'
import fs from 'fs'

/**
 * Positions des champs sur la feuille d'émargement (même repère que le script Python).
 * Origine (0,0) = bas gauche. Coordonnées en points.
 * Exporté pour le script scripts/debug_emargement_grille.ts
 */
export const POSITIONS_EMARGEMENT = {
  formation: { x: 70, y: 748 },
  duree: { x: 50, y: 729 },
  client: { x: 50, y: 709 },
  adresse: { x: 63, y: 690 },
  date: { x: 80, y: 594 },
  heure: { x: 200, y: 594 },
  nom_formateur: { x: 140, y: 32 },
  signature: { x: 440, y: 1, width: 140, height: 55 },
} as const

const POSITIONS = POSITIONS_EMARGEMENT

const FONT_SIZE = 11

/** Chemins possibles pour la police Poppins (même fichier que le script Python). */
const POPPINS_PATHS = [
  path.join(process.cwd(), 'scripts', 'fonts', 'Poppins-Regular.ttf'),
  path.join(process.cwd(), 'public', 'fonts', 'Poppins-Regular.ttf'),
]

export interface EmargementData {
  formation: string
  duree: string
  client: string
  adresse?: string
  date: string
  heure?: string
  nom_formateur: string
  /** Chemin absolu ou relatif vers une image PNG de signature du formateur (optionnel) */
  signaturePath?: string
}

/**
 * Remplit le template PDF avec les données de la session et retourne le PDF en buffer.
 * Le template doit être placé dans public/emargement_template.pdf
 * Utilise la police Poppins si disponible (scripts/fonts ou public/fonts), sinon Helvetica.
 */
export async function fillEmargementTemplate(data: EmargementData): Promise<Uint8Array> {
  const templatePath = path.join(process.cwd(), 'public', 'emargement_template.pdf')
  if (!fs.existsSync(templatePath)) {
    throw new Error(
      `Template introuvable : ${templatePath}. Copie ta "Feuille d'émargement.pdf" dans public/emargement_template.pdf`
    )
  }
  const templateBytes = fs.readFileSync(templatePath)
  const pdfDoc = await PDFDocument.load(templateBytes)
  pdfDoc.registerFontkit(fontkit)

  const poppinsPath = POPPINS_PATHS.find((p) => fs.existsSync(p))
  const font = poppinsPath
    ? await pdfDoc.embedFont(fs.readFileSync(poppinsPath))
    : await pdfDoc.embedFont(StandardFonts.Helvetica)

  const pages = pdfDoc.getPages()
  const page = pages[0]

  page.drawText(data.formation, {
    x: POSITIONS.formation.x,
    y: POSITIONS.formation.y,
    size: FONT_SIZE,
    font,
  })
  page.drawText(data.duree, {
    x: POSITIONS.duree.x,
    y: POSITIONS.duree.y,
    size: FONT_SIZE,
    font,
  })
  page.drawText(data.client, {
    x: POSITIONS.client.x,
    y: POSITIONS.client.y,
    size: FONT_SIZE,
    font,
  })
  if (data.adresse) {
    page.drawText(data.adresse, {
      x: POSITIONS.adresse.x,
      y: POSITIONS.adresse.y,
      size: FONT_SIZE,
      font,
    })
  }
  page.drawText(data.date, {
    x: POSITIONS.date.x,
    y: POSITIONS.date.y,
    size: FONT_SIZE,
    font,
  })
  if (data.heure) {
    page.drawText(data.heure, {
      x: POSITIONS.heure.x,
      y: POSITIONS.heure.y,
      size: FONT_SIZE,
      font,
    })
  }
  page.drawText(data.nom_formateur, {
    x: POSITIONS.nom_formateur.x,
    y: POSITIONS.nom_formateur.y,
    size: FONT_SIZE,
    font,
  })

  if (data.signaturePath) {
    const fullPath = path.isAbsolute(data.signaturePath)
      ? data.signaturePath
      : path.join(process.cwd(), data.signaturePath)
    if (fs.existsSync(fullPath)) {
      const pngBytes = fs.readFileSync(fullPath)
      const signatureImage = await pdfDoc.embedPng(pngBytes)
      const pos = POSITIONS.signature
      const fitted = signatureImage.scaleToFit(pos.width, pos.height)
      page.drawImage(signatureImage, {
        x: pos.x,
        y: pos.y,
        width: fitted.width,
        height: fitted.height,
      })
    }
  }

  return pdfDoc.save()
}

/**
 * Formate la durée du module (en minutes) pour l'affichage.
 */
export function formatDuree(dureeMinutes: number | null | undefined): string {
  if (dureeMinutes == null || dureeMinutes <= 0) return '–'
  if (dureeMinutes >= 480) return `${Math.round(dureeMinutes / 480)} jour(s)`
  if (dureeMinutes >= 60) return `${(dureeMinutes / 60).toFixed(1)} h`
  return `${dureeMinutes} min`
}

const PARIS_TZ = 'Europe/Paris'

/**
 * Heure de début et de fin de séance (fuseau Europe/Paris) : début + durée prévue du module (minutes).
 * Sans durée valide, seule l'heure de début est renvoyée.
 */
export function formatEmargementHeurePlage(
  dateSession: Date,
  dureeMinutes: number | null | undefined
): string {
  const heureFmt = new Intl.DateTimeFormat('fr-FR', {
    timeZone: PARIS_TZ,
    hour: '2-digit',
    minute: '2-digit',
  })
  const debut = heureFmt.format(dateSession)
  if (dureeMinutes == null || dureeMinutes <= 0) {
    return debut
  }
  const fin = new Date(dateSession.getTime() + dureeMinutes * 60_000)
  return `${debut} – ${heureFmt.format(fin)}`
}
