import { PDFDocument, StandardFonts } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import path from 'path'
import fs from 'fs'

/**
 * Positions des champs sur le template attestation (paysage 842×595 pt).
 * Origine (0,0) = bas gauche. À ajuster si le rendu ne correspond pas au template.
 * Exporté pour le script scripts/debug_attestation_grille.ts
 */
export const POSITIONS_ATTESTATION = {
  stagiaire: { x: 110, y: 200 },
  formation: { x: 205, y: 343 },
  date_session: { x: 153, y: 323 },
  lieu: { x: 324, y: 304 },
  client: { x: 199, y: 284 },
  formateur: { x: 318, y: 264 },
  signature: { x: 510, y: 28, width: 160, height: 70 },
  date_delivrance: { x: 600, y: 128 },
} as const

const FONT_SIZE_LATO = 13
const FONT_SIZE_FORMATEUR = FONT_SIZE_LATO - 1
const FONT_SIZE_STAGIAIRE = 43

const fontPath = (name: string) => [
  path.join(process.cwd(), 'scripts', 'fonts', name),
  path.join(process.cwd(), 'public', 'fonts', name),
]

const SIGNATURES_DIR = path.join(process.cwd(), 'public', 'signatures')

/** Génère un slug à partir du prénom + nom (ex. "Cyrille Moneta" → "cyrille-moneta"). */
function formateurSlug(prenom: string, nom: string): string {
  const raw = `${(prenom || '').trim()} ${(nom || '').trim()}`.trim()
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
}

/**
 * Retourne le chemin du fichier de signature pour un formateur, s’il existe.
 * Cherche d’abord public/signatures/{formateur_id}.png, puis public/signatures/{slug}.png.
 */
export function getSignaturePathForFormateur(formateur: {
  id: string
  nom: string
  prenom: string
}): string | undefined {
  if (!fs.existsSync(SIGNATURES_DIR)) return undefined
  const byId = path.join(SIGNATURES_DIR, `${formateur.id}.png`)
  if (fs.existsSync(byId)) return byId
  const slug = formateurSlug(formateur.prenom, formateur.nom)
  if (!slug) return undefined
  const bySlug = path.join(SIGNATURES_DIR, `${slug}.png`)
  if (fs.existsSync(bySlug)) return bySlug
  return undefined
}

const LATO_BOLD_PATHS = fontPath('Lato-Bold.ttf')
const PLAYFAIR_PATHS = fontPath('PlayfairDisplay-VariableFont_wght.ttf')

export interface AttestationTemplateData {
  stagiaireNom: string
  stagiairePrenom: string
  formation: string
  date_session: string
  lieu: string
  client: string
  formateur: string
  /** Chemin absolu ou relatif (depuis process.cwd()) vers une image PNG de signature (optionnel) */
  signaturePath?: string
  date_delivrance: string
}

/**
 * Remplit le template PDF d'attestation avec les données de l'inscription.
 * Template : public/attestation_template.pdf
 * Utilise Poppins si disponible, sinon Helvetica.
 */
export async function fillAttestationTemplate(
  data: AttestationTemplateData
): Promise<Uint8Array> {
  const templatePath = path.join(process.cwd(), 'public', 'attestation_template.pdf')
  if (!fs.existsSync(templatePath)) {
    throw new Error(
      `Template introuvable : ${templatePath}. Copie ton modèle dans public/attestation_template.pdf`
    )
  }
  const templateBytes = fs.readFileSync(templatePath)
  const pdfDoc = await PDFDocument.load(templateBytes)
  pdfDoc.registerFontkit(fontkit)

  const latoPath = LATO_BOLD_PATHS.find((p) => fs.existsSync(p))
  const fontLato = latoPath
    ? await pdfDoc.embedFont(fs.readFileSync(latoPath))
    : await pdfDoc.embedFont(StandardFonts.HelveticaBold)

  // Police stagiaire : Playfair si possible ; la VF peut échouer avec pdf-lib → repli sur Lato
  const stagiaireFontPath = PLAYFAIR_PATHS.find((p) => fs.existsSync(p))
  let fontStagiaire = fontLato
  if (stagiaireFontPath) {
    try {
      fontStagiaire = await pdfDoc.embedFont(fs.readFileSync(stagiaireFontPath))
    } catch (err) {
      console.warn(
        '[fillAttestationTemplate] Police Playfair indisponible, utilisation de Lato pour le nom:',
        err
      )
    }
  }

  const page = pdfDoc.getPage(0)

  const stagiaireLabel = `${(data.stagiaireNom || '').toUpperCase()} ${data.stagiairePrenom || ''}`.trim()
  const lieuLabel = data.lieu || '–'
  const clientLabel = data.client || ''

  page.drawText(stagiaireLabel, {
    x: POSITIONS_ATTESTATION.stagiaire.x,
    y: POSITIONS_ATTESTATION.stagiaire.y,
    size: FONT_SIZE_STAGIAIRE,
    font: fontStagiaire,
  })
  page.drawText(data.formation, {
    x: POSITIONS_ATTESTATION.formation.x,
    y: POSITIONS_ATTESTATION.formation.y,
    size: FONT_SIZE_LATO,
    font: fontLato,
  })
  page.drawText(data.date_session, {
    x: POSITIONS_ATTESTATION.date_session.x,
    y: POSITIONS_ATTESTATION.date_session.y,
    size: FONT_SIZE_LATO,
    font: fontLato,
  })
  page.drawText(lieuLabel, {
    x: POSITIONS_ATTESTATION.lieu.x,
    y: POSITIONS_ATTESTATION.lieu.y,
    size: FONT_SIZE_LATO,
    font: fontLato,
  })
  if (clientLabel) {
    page.drawText(clientLabel, {
      x: POSITIONS_ATTESTATION.client.x,
      y: POSITIONS_ATTESTATION.client.y,
      size: FONT_SIZE_LATO,
      font: fontLato,
    })
  }
  page.drawText(data.formateur, {
    x: POSITIONS_ATTESTATION.formateur.x,
    y: POSITIONS_ATTESTATION.formateur.y,
    size: FONT_SIZE_FORMATEUR,
    font: fontLato,
  })

  page.drawText(data.date_delivrance, {
    x: POSITIONS_ATTESTATION.date_delivrance.x,
    y: POSITIONS_ATTESTATION.date_delivrance.y,
    size: FONT_SIZE_LATO,
    font: fontLato,
  })

  if (data.signaturePath) {
    const fullPath = path.isAbsolute(data.signaturePath)
      ? data.signaturePath
      : path.join(process.cwd(), data.signaturePath)
    if (fs.existsSync(fullPath)) {
      const pngBytes = fs.readFileSync(fullPath)
      const signatureImage = await pdfDoc.embedPng(pngBytes)
      const pos = POSITIONS_ATTESTATION.signature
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
