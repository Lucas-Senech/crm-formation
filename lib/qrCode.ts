import QRCode from 'qrcode'

export async function generateQrDataUrl(
  text: string,
  size = 512
): Promise<string> {
  return QRCode.toDataURL(text, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  })
}

export async function generateQrPngBuffer(text: string, size = 512): Promise<Buffer> {
  return QRCode.toBuffer(text, {
    width: size,
    margin: 2,
    type: 'png',
    errorCorrectionLevel: 'M',
  })
}
