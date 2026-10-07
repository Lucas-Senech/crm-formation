import Link from 'next/link'
import Button from '@/components/Button'
import { FileQuestion } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-card border border-accent/30 rounded-xl p-8 text-center shadow-xl">
        <FileQuestion className="mx-auto text-accent mb-4" size={48} />
        <h1 className="text-xl font-semibold text-text-primary mb-2">Page introuvable</h1>
        <p className="text-text-secondary text-sm mb-6">
          La page que vous recherchez n’existe pas ou a été déplacée.
        </p>
        <Link href="/dashboard">
          <Button variant="outline">Retour au tableau de bord</Button>
        </Link>
      </div>
    </div>
  )
}
