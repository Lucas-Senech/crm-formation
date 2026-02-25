import { NextRequest, NextResponse } from 'next/server'

// Middleware simple basé sur un cookie applicatif "crm_auth"
// - si crm_auth=1 → accès à tout le CRM
// - sinon → seules les routes publiques sont accessibles, les autres redirigent vers /login
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  // Routes publiques : accessibles sans être connecté
  const isPublicRoute =
    pathname === '/' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/logo') ||
    pathname.startsWith('/public')

  const isAuthenticated = req.cookies.get('crm_auth')?.value === '1'

  // Si déjà "authentifié" et qu'on va sur /login → renvoyer sur /dashboard
  if (isAuthenticated && pathname.startsWith('/login')) {
    return NextResponse.redirect(new URL('/dashboard', req.url))
  }

  // Routes publiques : toujours autorisées
  if (isPublicRoute) {
    return NextResponse.next()
  }

  // Pour toutes les autres routes : si pas authentifié
  if (!isAuthenticated) {
    // Les appels API reçoivent 401 JSON pour que le front puisse réagir
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
    }
    const loginUrl = new URL('/login', req.url)
    return NextResponse.redirect(loginUrl)
  }

  // Authentifié → accès à toutes les routes
  return NextResponse.next()
}

// Appliquer le middleware sur toutes les routes app/pages et API,
// en excluant les assets statiques (_next, images, favicon, etc.)
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}

