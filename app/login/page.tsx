'use client'

import { useState, FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { LogIn } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import Button from '@/components/Button'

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
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (error) {
        // Message plus clair pour l'utilisateur
        if (error.message.toLowerCase().includes('invalid login credentials')) {
          setError('Identifiants incorrects. Vérifiez votre email et votre mot de passe.')
        } else {
          setError(error.message)
        }
        return
      }

      // Marquer l'utilisateur comme connecté pour le middleware
      const isSecure = typeof window !== 'undefined' && window.location?.protocol === 'https:'
      document.cookie = `crm_auth=1; path=/; max-age=${60 * 60 * 8}; SameSite=Lax${isSecure ? '; Secure' : ''}` // 8h

      // Redirection vers le dashboard avec rechargement complet
      // (pour que le middleware voie immédiatement le cookie)
      window.location.href = '/dashboard'
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la connexion.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-[calc(100vh-5rem)] flex items-center justify-center px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full bg-card border border-border rounded-xl shadow-xl shadow-black/40 p-8">
        <div className="flex flex-col items-center mb-6">
          <LogIn className="text-ringenwald-red mb-3" size={32} />
          <h1 className="text-2xl font-semibold text-white">Connexion</h1>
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

