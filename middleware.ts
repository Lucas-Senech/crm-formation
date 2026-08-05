import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/auth-helpers-nextjs'

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({
    request: req,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return req.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            req.cookies.set(name, value)
          })
          res = NextResponse.next({
            request: req,
          })
          cookiesToSet.forEach(({ name, value, options }) => {
            res.cookies.set(name, value, options)
          })
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = req.nextUrl

  // Routes publiques (pas d'auth obligatoire)
  const isPublicRoute =
    pathname.startsWith('/login') ||
    pathname.startsWith('/api/auth/login') ||
    pathname.startsWith('/evaluation/') ||
    pathname.startsWith('/api/evaluations') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/logo') ||
    pathname.startsWith('/public')

  // Si pas connecté et route protégée => rediriger vers /login
  if (!user && !isPublicRoute) {
    const redirectUrl = new URL('/login', req.url)
    redirectUrl.searchParams.set('redirectTo', pathname || '/dashboard')
    const redirectRes = NextResponse.redirect(redirectUrl)
    res.cookies.getAll().forEach((cookie) => {
      redirectRes.cookies.set(cookie.name, cookie.value)
    })
    return redirectRes
  }

  // Si déjà connecté et sur /login => rediriger vers /dashboard
  if (user && pathname.startsWith('/login')) {
    const redirectUrl = new URL('/dashboard', req.url)
    const redirectRes = NextResponse.redirect(redirectUrl)
    res.cookies.getAll().forEach((cookie) => {
      redirectRes.cookies.set(cookie.name, cookie.value)
    })
    return redirectRes
  }

  return res
}

export const config = {
  matcher: [
    /*
     * Protéger toutes les routes sauf :
     * - fichiers statiques (_next, images, etc.)
     * - API publiques d'évaluation
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}
