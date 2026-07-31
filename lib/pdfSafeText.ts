import type { PDFFont, PDFPage } from 'pdf-lib'
import { rgb } from 'pdf-lib'

/** Caractères non encodables en WinAnsi (Helvetica) — emoji, symboles rares, etc. */
export function stripUnsupportedPdfChars(text: string): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\uFFFD/g, '')
}

export function drawPdfTextSafely(
  page: PDFPage,
  text: string,
  options: {
    x: number
    y: number
    size: number
    font: PDFFont
    fontFallback?: PDFFont
  }
): void {
  const drawOpts = {
    x: options.x,
    y: options.y,
    size: options.size,
    font: options.font,
    color: rgb(0, 0, 0),
  }

  try {
    page.drawText(text, drawOpts)
    return
  } catch {
    /* WinAnsi ou glyphe absent — repli ci-dessous */
  }

  const stripped = stripUnsupportedPdfChars(text)
  if (stripped && stripped !== text) {
    try {
      page.drawText(stripped, drawOpts)
      return
    } catch {
      /* continue */
    }
  }

  if (options.fontFallback) {
    page.drawText(stripUnsupportedPdfChars(text), {
      ...drawOpts,
      font: options.fontFallback,
    })
    return
  }

  const ascii = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')
  page.drawText(ascii, drawOpts)
}
