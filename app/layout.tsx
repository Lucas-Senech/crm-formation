import type { Metadata, Viewport } from 'next'
import Navigation from '@/components/Navigation'
import Providers from '@/components/Providers'
import './globals.css'

export const metadata: Metadata = {
  title: 'CRM Formation - Ringenwald Incendie',
  description: 'Gestion de formations pour Ringenwald Incendie',
  applicationName: 'CRM Formation',
  appleWebApp: {
    capable: true,
    title: 'CRM Formation',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icon-192.png', sizes: '180x180', type: 'image/png' }],
  },
}

export const viewport: Viewport = {
  themeColor: '#000000',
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
