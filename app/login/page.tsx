'use client'

import { useState, FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { LogIn } from 'lucide-react'
import Button from '@/components/Button'

function mapClientError(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('failed to fetch') || lower.includes('network') || lower.includes('connection')) {
    return 'Impossible de contacter le serveur. Vérifiez votre connexion internet et réessayez.'
  }
  return message
}

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        setError(data.error || 'Identifiants incorrects.')
        return
      }

      router.refresh()
      router.push('/dashboard')
    } catch (err: any) {
      setError(mapClientError(err.message || 'Erreur lors de la connexion.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-[calc(100vh-5rem)] flex items-center justify-center px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full bg-card border border-border rounded-xl shadow-xl shadow-card-hover p-8">
        <div className="flex flex-col items-center mb-6">
          <LogIn className="text-ringenwald-red mb-3" size={32} />
          <h1 className="text-2xl font-semibold text-text-primary">Connexion</h1>
          <p className="mt-2 text-sm text-text-secondary text-center">
            Accès réservé au personnel Ringenwald. Saisissez votre email et votre mot de passe.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1">
              Email professionnel
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
              autoComplete="email"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1">
              Mot de passe
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
              autoComplete="current-password"
            />
          </div>

          {error && (
            <p className="text-sm text-ringenwald-red mt-1">
              {error}
            </p>
          )}

          <div className="pt-2">
            <Button
              type="submit"
              disabled={loading}
              className="w-full"
            >
              {loading ? 'Connexion en cours...' : 'Se connecter'}
            </Button>
          </div>
        </form>

        <p className="mt-4 text-xs text-text-secondary text-center">
          Si vous n&apos;avez pas encore de compte, demandez à un administrateur de vous créer un accès.
        </p>
      </div>
    </div>
  )
}

