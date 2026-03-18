import type { Metadata } from 'next'
import Navigation from '@/components/Navigation'
import Providers from '@/components/Providers'
import './globals.css'

export const metadata: Metadata = {
  title: 'CRM Formation - Ringenwald Incendie',
  description: 'Gestion de formations pour Ringenwald Incendie',
  icons: {
    icon: '/favicon.svg',
    apple: '/favicon.svg',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="fr">
      <body>
        <Providers>
          <Navigation />
          <main className="min-h-screen bg-background">
            {children}
          </main>
        </Providers>
      </body>
    </html>
  )
}
