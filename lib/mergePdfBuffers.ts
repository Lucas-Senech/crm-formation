import { PDFDocument } from 'pdf-lib'

/** Fusionne plusieurs PDF en un seul document, dans l’ordre donné. Ignore les parties illisibles. */
export async function mergePdfBuffers(parts: Uint8Array[]): Promise<Uint8Array> {
  if (parts.length === 0) {
    const empty = await PDFDocument.create()
    return empty.save()
  }
  const merged = await PDFDocument.create()
  for (const part of parts) {
    if (!part?.length) continue
    try {
      const doc = await PDFDocument.load(part, { ignoreEncryption: true })
      const indices = doc.getPageIndices()
      if (indices.length === 0) continue
      const copied = await merged.copyPages(doc, indices)
      copied.forEach((p) => merged.addPage(p))
    } catch (err) {
      console.error('[mergePdfBuffers] Partie ignorée (PDF illisible ou protégé):', err)
    }
  }
  if (merged.getPageCount() === 0) {
    throw new Error('Aucune page PDF valide après fusion')
  }
  return merged.save()
}
