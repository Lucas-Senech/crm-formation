'use client'

import { useEffect } from 'react'
import Button from '@/components/Button'
import { AlertTriangle } from 'lucide-react'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Application error:', error)
  }, [error])

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-card border border-ringenwald-red/30 rounded-xl p-8 text-center shadow-xl">
        <AlertTriangle className="mx-auto text-ringenwald-red mb-4" size={48} />
        <h1 className="text-xl font-semibold text-text-primary mb-2">Une erreur est survenue</h1>
        <p className="text-text-secondary text-sm mb-6">
          {error.message || 'Erreur inattendue. Veuillez réessayer.'}
        </p>
        <Button onClick={reset} variant="outline">
          Réessayer
        </Button>
      </div>
    </div>
  )
}
