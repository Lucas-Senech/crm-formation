import { PDFDocument } from 'pdf-lib'

export async function mergePdfDocuments(pdfBytesList: Uint8Array[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create()

  for (const bytes of pdfBytesList) {
    const doc = await PDFDocument.load(bytes)
    const pages = await merged.copyPages(doc, doc.getPageIndices())
    pages.forEach((page) => merged.addPage(page))
  }

  return merged.save()
}
