/**
 * Génère deux PDF pour ajuster les positions du template attestation :
 * - attestation_grille.pdf : grille de repère + labels des positions actuelles
 * - attestation_rempli.pdf : template rempli avec des données d'exemple
 *
 * À lancer depuis la racine du projet : npx ts-node scripts/debug_attestation_grille.ts
 */
const path = require('path')
const fs = require('fs')
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib')
const {
  fillAttestationTemplate,
  POSITIONS_ATTESTATION,
} = require('../lib/fillAttestationTemplate')

const TEMPLATE_PATH = path.join(process.cwd(), 'public', 'attestation_template.pdf')
const OUT_GRILLE = path.join(process.cwd(), 'scripts', 'attestation_grille.pdf')
const OUT_REMPLI = path.join(process.cwd(), 'scripts', 'attestation_rempli.pdf')

async function main() {
  if (!fs.existsSync(TEMPLATE_PATH)) {
    console.error(
      `Template introuvable : ${TEMPLATE_PATH}\nCopie ton Attestation_template.pdf dans public/attestation_template.pdf`
    )
    process.exit(1)
  }

  const templateBytes = fs.readFileSync(TEMPLATE_PATH)
  const pdfDoc = await PDFDocument.load(templateBytes)
  const page = pdfDoc.getPage(0)
  const w = page.getWidth()
  const h = page.getHeight()

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const gray = rgb(0.5, 0.5, 0.5)
  const red = rgb(0.8, 0, 0)

  // Grille tous les 50 pt avec coordonnées
  const step = 50
  for (let x = 0; x <= w; x += step) {
    page.drawLine({
      start: { x, y: 0 },
      end: { x, y: h },
      thickness: 0.3,
      color: gray,
    })
    page.drawText(String(x), { x, y: 8, size: 8, font, color: gray })
    page.drawText(String(x), { x, y: h - 14, size: 8, font, color: gray })
  }
  for (let y = 0; y <= h; y += step) {
    page.drawLine({
      start: { x: 0, y },
      end: { x: w, y },
      thickness: 0.3,
      color: gray,
    })
    page.drawText(String(y), { x: 4, y, size: 8, font, color: gray })
    page.drawText(String(y), { x: w - 28, y, size: 8, font, color: gray })
  }

  // Labels des positions actuelles (pour ajuster dans lib/fillAttestationTemplate.ts)
  const positions = POSITIONS_ATTESTATION as Record<string, { x: number; y: number; width?: number; height?: number }>
  for (const [name, pos] of Object.entries(positions)) {
    if (pos.width != null && pos.height != null) {
      // Zone (ex. signature) : dessiner un rectangle
      page.drawRectangle({
        x: pos.x,
        y: pos.y,
        width: pos.width,
        height: pos.height,
        borderColor: red,
        borderWidth: 1,
      })
      page.drawText(`[${name}] x=${pos.x} y=${pos.y} w=${pos.width} h=${pos.height}`, {
        x: pos.x,
        y: pos.y + pos.height + 2,
        size: 9,
        font,
        color: red,
      })
    } else {
      page.drawText(`[${name}] x=${pos.x} y=${pos.y}`, {
        x: pos.x,
        y: pos.y,
        size: 10,
        font,
        color: red,
      })
    }
  }

  const grilleBytes = await pdfDoc.save()
  fs.writeFileSync(OUT_GRILLE, grilleBytes)
  console.log('Grille générée :', OUT_GRILLE)

  // PDF rempli avec données d'exemple (avec signature si le fichier existe)
  const signaturePath = path.join(process.cwd(), 'public', 'signatures', 'cyrille-moneta.png')
  const rempliBytes = await fillAttestationTemplate({
    stagiaireNom: 'Dupont',
    stagiairePrenom: 'Jean',
    formation: 'SSI (Sensibilisation Sécurité Incendie)',
    date_session: '16/02/2025',
    lieu: 'Client Example - 1 rue du Formateur, 67000 Strasbourg',
    client: 'Entreprise Example SA',
    formateur: 'MONETA Cyrille',
    signaturePath: fs.existsSync(signaturePath) ? signaturePath : undefined,
    date_delivrance: '16/02/2025',
  })
  fs.writeFileSync(OUT_REMPLI, Buffer.from(rempliBytes))
  console.log('Rempli généré :', OUT_REMPLI)

  console.log('\nOuvre les deux PDF pour comparer et ajuster POSITIONS_ATTESTATION dans lib/fillAttestationTemplate.ts')
  console.log('Pour déplacer la signature : modifie signature.x, signature.y, signature.width, signature.height')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
