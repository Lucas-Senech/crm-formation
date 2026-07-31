'use client'

import { useEffect, useState } from 'react'
import { Download, Copy, QrCode } from 'lucide-react'
import Modal from './Modal'
import Button from './Button'

interface QuestionnaireQrModalProps {
  isOpen: boolean
  onClose: () => void
  sessionId: string
  sessionLabel?: string
}

export default function QuestionnaireQrModal({
  isOpen,
  onClose,
  sessionId,
  sessionLabel,
}: QuestionnaireQrModalProps) {
  const [loading, setLoading] = useState(true)
  const [url, setUrl] = useState('')
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen || !sessionId) return

    setLoading(true)
    setError(null)
    fetch(`/api/sessions/${sessionId}/questionnaire-qr`)
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          setError(data.error)
          return
        }
        setUrl(data.url)
        setQrDataUrl(data.qrDataUrl)
      })
      .catch(() => setError('Impossible de générer le QR code'))
      .finally(() => setLoading(false))
  }, [isOpen, sessionId])

  const handleCopy = async () => {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      alert('Lien copié dans le presse-papiers')
    } catch {
      alert('Copie impossible — sélectionnez le lien manuellement')
    }
  }

  const handleDownload = () => {
    if (!qrDataUrl) return
    const link = document.createElement('a')
    link.href = qrDataUrl
    link.download = `qr-questionnaire-${sessionId.slice(0, 8)}.png`
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  const handlePrint = () => {
    if (!qrDataUrl || !url) return
    const w = window.open('', '_blank', 'width=600,height=720')
    if (!w) return
    w.document.write(`
      <!DOCTYPE html>
      <html><head><title>QR Questionnaire</title>
      <style>
        body { font-family: sans-serif; text-align: center; padding: 2rem; }
        img { width: 320px; height: 320px; }
        h1 { font-size: 1.25rem; margin-bottom: 0.5rem; }
        p { color: #444; font-size: 0.9rem; word-break: break-all; }
      </style></head><body>
        <h1>Questionnaire de satisfaction</h1>
        ${sessionLabel ? `<p><strong>${sessionLabel}</strong></p>` : ''}
        <p>Scannez ce QR code avec votre téléphone</p>
        <img src="${qrDataUrl}" alt="QR code questionnaire" />
        <p style="margin-top:1rem;font-size:0.75rem">${url}</p>
      </body></html>
    `)
    w.document.close()
    w.focus()
    setTimeout(() => w.print(), 300)
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="QR code questionnaire">
      <div className="space-y-4">
        <p className="text-sm text-text-secondary">
          Affichez ce QR code en fin de formation (vidéoprojecteur ou affiche). Les participants scannent,
          choisissent leur nom et remplissent le questionnaire — sans connexion.
        </p>

        {loading && (
          <p className="text-center text-text-secondary py-8">Génération du QR code…</p>
        )}

        {error && (
          <p className="text-sm text-ringenwald-red bg-ringenwald-red/10 border border-ringenwald-red/30 rounded-lg px-4 py-3">
            {error}
          </p>
        )}

        {!loading && qrDataUrl && (
          <>
            <div className="flex justify-center p-4 bg-white rounded-xl">
              <img
                src={qrDataUrl}
                alt="QR code questionnaire formation"
                className="w-64 h-64"
                width={256}
                height={256}
              />
            </div>

            {url && (
              <p className="text-xs text-text-secondary break-all text-center bg-background border border-border rounded-lg p-3">
                {url}
              </p>
            )}

            <div className="flex flex-wrap gap-2 justify-end">
              <Button type="button" variant="outline" onClick={handleCopy} disabled={!url}>
                <Copy size={16} className="mr-2" />
                Copier le lien
              </Button>
              <Button type="button" variant="outline" onClick={handleDownload}>
                <Download size={16} className="mr-2" />
                Télécharger PNG
              </Button>
              <Button type="button" onClick={handlePrint}>
                <QrCode size={16} className="mr-2" />
                Imprimer
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
