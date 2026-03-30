import type { SupabaseClient } from '@supabase/supabase-js'

const BUCKET = 'attestations'

/** Extrait la clé objet dans le bucket depuis une URL Supabase Storage. */
export function extractAttestationStorageKeyFromUrl(url: string): string | null {
  if (!url || typeof url !== 'string') return null
  const trimmed = url.trim()
  if (!trimmed.startsWith('http')) return null

  const encodings = [
    `/object/public/${BUCKET}/`,
    `/object/authenticated/${BUCKET}/`,
    `/object/sign/${BUCKET}/`,
  ]
  for (const marker of encodings) {
    const i = trimmed.indexOf(marker)
    if (i !== -1) {
      let key = trimmed.slice(i + marker.length).split('?')[0]
      try {
        key = decodeURIComponent(key)
      } catch {
        /* garder tel quel */
      }
      return key || null
    }
  }
  return null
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
 * Récupère les octets d’un PDF d’attestation : d’abord via le service role (bucket privé OK),
 * puis en secours par HTTP sur l’URL enregistrée.
 */
export async function fetchAttestationPdfBytes(
  supabaseAdmin: SupabaseClient,
  attestationUrl: string
): Promise<{ bytes: Uint8Array; source: 'storage' | 'http' } | { error: string }> {
  const key = extractAttestationStorageKeyFromUrl(attestationUrl)
  if (key) {
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(key)
    if (!error && data) {
      const buf = new Uint8Array(await data.arrayBuffer())
      if (isPdfMagic(buf)) {
        return { bytes: buf, source: 'storage' }
      }
    }
  }

  try {
    const res = await fetch(attestationUrl, {
      cache: 'no-store',
      headers: { Accept: 'application/pdf,*/*' },
    })
    if (!res.ok) {
      return {
        error: `Téléchargement HTTP ${res.status} — vérifie que le bucket « ${BUCKET} » est lisible (public ou clé d’accès).`,
      }
    }
    const buf = new Uint8Array(await res.arrayBuffer())
    if (!isPdfMagic(buf)) {
      return {
        error:
          'Le fichier récupéré n’est pas un PDF valide (accès refusé ou page d’erreur). Utilisez Storage avec service role ou un bucket public.',
      }
    }
    return { bytes: buf, source: 'http' }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { error: `Réseau : ${msg}` }
  }
}
