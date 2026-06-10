/**
 * One-off : npm install -D sharp && node scripts/regenerate-dossier-logo.cjs
 * Puis : npm uninstall sharp (le PNG est versionné, sharp ne doit pas être en prod)
 */
const sharp = require('sharp')
const path = require('path')

const root = path.join(__dirname, '..')
const svg = path.join(root, 'public', 'logo-ringenwald.svg')
const out = path.join(root, 'public', 'logo-ringenwald-dossier.png')

/** Largeur raster élevée (~4× l’affichage PDF) pour éviter le crénelage ; le PDF redimensionne à LOGO_DISPLAY_W. */
const RASTER_WIDTH = 800

sharp(svg)
  .png({ compressionLevel: 9, effort: 10 })
  .resize({ width: RASTER_WIDTH, kernel: sharp.kernel.lanczos3 })
  .toFile(out)
  .then(() => console.log('Écrit', out))
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
