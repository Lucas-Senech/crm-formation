/** Détecte un en-tête PDF (%PDF) sur le début d’un buffer (réponse API ou fichier). */
export function isLikelyPdfBuffer(buffer: ArrayBuffer): boolean {
  const u = new Uint8Array(buffer.slice(0, 8))
  return (
    u.length >= 4 &&
    u[0] === 0x25 &&
    u[1] === 0x50 &&
    u[2] === 0x44 &&
    u[3] === 0x46
  )
}
