import type { SupabaseClient } from '@supabase/supabase-js'

const BUCKET = 'attestations'

/** Extrait la clé objet principale depuis une URL Supabase Storage (public, signée, etc.). */
export function extractAttestationStorageKeyFromUrl(url: string): string | null {
  if (!url || typeof url !== 'string') return null
  const trimmed = url.trim()
  if (!trimmed.startsWith('http')) return null

  const esc = BUCKET.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const patterns: RegExp[] = [
    new RegExp(`/object/public/${esc}/(.+?)(?:\\?|#|$)`, 'i'),
    new RegExp(`/object/authenticated/${esc}/(.+?)(?:\\?|#|$)`, 'i'),
    new RegExp(`/object/sign/${esc}/(.+?)(?:\\?|#|$)`, 'i'),
  ]
  for (const re of patterns) {
    const m = trimmed.match(re)
    if (m?.[1]) {
      let key = m[1].replace(/^\/+/, '')
      try {
        key = decodeURIComponent(key)
      } catch {
        /* garder tel quel */
      }
      return key || null
    }
  }

  const legacy = [
    `/object/public/${BUCKET}/`,
    `/object/authenticated/${BUCKET}/`,
    `/object/sign/${BUCKET}/`,
  ]
  for (const marker of legacy) {
    const i = trimmed.indexOf(marker)
    if (i !== -1) {
      let key = trimmed.slice(i + marker.length).split(/[?#]/)[0]
      try {
        key = decodeURIComponent(key)
      } catch {
        /* */
      }
      return key.replace(/^\/+/, '') || null
    }
  }

  const loose = trimmed.match(new RegExp(`/${esc}/([^?#]+)`, 'i'))
  if (loose?.[1]) {
    try {
      return decodeURIComponent(loose[1].replace(/^\/+/, ''))
    } catch {
      return loose[1].replace(/^\/+/, '')
    }
  }

  return null
}

/** Plusieurs variantes de clé à essayer (encodage, sous-chemins). */
export function attestationStorageKeyCandidates(url: string): string[] {
  const seen = new Set<string>()
  const add = (k: string | null | undefined) => {
    if (!k) return
    const t = k.replace(/^\/+/, '').trim()
    if (t) seen.add(t)
  }

  add(extractAttestationStorageKeyFromUrl(url))

  try {
    const u = new URL(url)
    const path = u.pathname
    const idx = path.toLowerCase().indexOf(`/${BUCKET}/`)
    if (idx !== -1) {
      let rest = path.slice(idx + BUCKET.length + 2)
      try {
        rest = decodeURIComponent(rest)
      } catch {
        /* */
      }
      add(rest)
    }
  } catch {
    /* URL invalide */
  }

  return [...seen]
}

function isPdfMagic(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  )
}

/**
 * Récupère les octets d’un PDF d’attestation : essais Storage (service role) avec plusieurs clés,
 * puis repli HTTP sur l’URL enregistrée.
 */
export async function fetchAttestationPdfBytes(
  supabaseAdmin: SupabaseClient,
  attestationUrl: string
): Promise<{ bytes: Uint8Array; source: 'storage' | 'http' } | { error: string }> {
  const candidates = attestationStorageKeyCandidates(attestationUrl)

  for (const key of candidates) {
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(key)
    if (error) {
      continue
    }
    if (data) {
      const buf = new Uint8Array(await data.arrayBuffer())
      if (isPdfMagic(buf)) {
        return { bytes: buf, source: 'storage' }
      }
    }
  }

  try {
    const res = await fetch(attestationUrl, {
      cache: 'no-store',
      redirect: 'follow',
      headers: { Accept: 'application/pdf,*/*' },
    })
    if (!res.ok) {
      return {
        error: `HTTP ${res.status} — vérifiez le bucket « ${BUCKET} » (public ou service role) et l’URL enregistrée.`,
      }
    }
    const buf = new Uint8Array(await res.arrayBuffer())
    if (!isPdfMagic(buf)) {
      return {
        error:
          'Réponse non-PDF (accès refusé, page d’erreur ou URL obsolète). Réessayez après régénération de l’attestation.',
      }
    }
    return { bytes: buf, source: 'http' }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { error: `Réseau : ${msg}` }
  }
}
