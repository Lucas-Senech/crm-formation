import { PDFDocument } from 'pdf-lib'

/** Fusionne plusieurs PDF en un seul document, dans l’ordre donné. */
export async function mergePdfBuffers(parts: Uint8Array[]): Promise<Uint8Array> {
  if (parts.length === 0) {
    const empty = await PDFDocument.create()
    return empty.save()
  }
  const merged = await PDFDocument.create()
  for (const part of parts) {
    const doc = await PDFDocument.load(part)
    const copied = await merged.copyPages(doc, doc.getPageIndices())
    copied.forEach((p) => merged.addPage(p))
  }
  return merged.save()
}
