import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { supabaseAdmin } from './supabase'
import { generateAttestationPDF } from './generateAttestation'
import { getAttestationOptionalText, type AttestationData } from './attestationPositions'
import { extractAttestationStorageKeyFromUrl } from './attestationStorageDownload'
import { buildAttestationStorageKey } from './attestationStoragePath'

export const INSCRIPTION_ATTESTATION_SELECT = `
  id,
  presence_confirmee,
  attestation_delivree,
  stagiaires (
    nom,
    prenom,
    email,
    entreprise,
    fonction,
    notes
  ),
  sessions (
    date,
    client,
    adresse,
    formateurs (
      nom,
      prenom
    ),
    modules (
      titre,
      code,
      duree_validite
    )
  )
`

type StagiaireForAttestation = {
  nom: string
  prenom: string
  email?: string
  entreprise?: string | null
  fonction?: string | null
  notes?: string | null
}

type SessionForAttestation = {
  date: string
  client?: string | null
  adresse?: string | null
  formateurs?: {
    nom: string
    prenom: string
  } | null
  modules?: {
    titre: string
    code: string
    duree_validite?: number | null
  } | null
}

export interface InscriptionForAttestation {
  id: string
  presence_confirmee: boolean
  attestation_delivree: boolean
  stagiaires: StagiaireForAttestation
  sessions: SessionForAttestation
}

export function unwrapRelation<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value ?? null
}

export function normalizeInscriptionForAttestation(
  inscription: Record<string, unknown>
): InscriptionForAttestation | null {
  const stagiaires = unwrapRelation(
    inscription.stagiaires as StagiaireForAttestation | StagiaireForAttestation[] | null
  )
  const sessionsRaw = unwrapRelation(
    inscription.sessions as
      | (SessionForAttestation & {
          formateurs?: SessionForAttestation['formateurs'] | NonNullable<SessionForAttestation['formateurs']>[]
          modules?: SessionForAttestation['modules'] | NonNullable<SessionForAttestation['modules']>[]
        })
      | Array<SessionForAttestation & {
          formateurs?: SessionForAttestation['formateurs'] | NonNullable<SessionForAttestation['formateurs']>[]
          modules?: SessionForAttestation['modules'] | NonNullable<SessionForAttestation['modules']>[]
        }>
      | null
  )

  if (!stagiaires?.nom || !stagiaires?.prenom || !sessionsRaw?.date) return null

  const sessions: SessionForAttestation = {
    ...sessionsRaw,
    formateurs: unwrapRelation(sessionsRaw.formateurs) ?? null,
    modules: unwrapRelation(sessionsRaw.modules) ?? null,
  }

  return {
    id: String(inscription.id),
    presence_confirmee: Boolean(inscription.presence_confirmee),
    attestation_delivree: Boolean(inscription.attestation_delivree),
    stagiaires,
    sessions,
  }
}

export function buildAttestationData(inscription: InscriptionForAttestation): AttestationData {
  const sessionDate = new Date(inscription.sessions.date)
  const dateSession = format(sessionDate, 'dd MMMM yyyy', { locale: fr })
  const dateDelivrance = format(new Date(), 'dd MMMM yyyy', { locale: fr })

  return {
    stagiaireNom: inscription.stagiaires.nom,
    stagiairePrenom: inscription.stagiaires.prenom,
    moduleTitre: inscription.sessions.modules?.titre || 'Formation',
    moduleCode: inscription.sessions.modules?.code || '',
    dateSession,
    adresse: inscription.sessions.adresse || 'Non spécifié',
    client: inscription.sessions.client || 'Non spécifié',
    formateurPrenom: inscription.sessions.formateurs?.prenom,
    formateurNom: inscription.sessions.formateurs?.nom,
    stagiaireFonction: getAttestationOptionalText(inscription.stagiaires.fonction),
    stagiaireNotes: getAttestationOptionalText(inscription.stagiaires.notes),
    dateDelivrance,
  }
}

export function getAttestationStorageKey(inscription: InscriptionForAttestation): string {
  return buildAttestationStorageKey({
    inscriptionId: inscription.id,
    sessionDate: inscription.sessions.date,
    moduleCode: inscription.sessions.modules?.code,
    client: inscription.sessions.client,
    entreprise: inscription.stagiaires.entreprise,
    stagiairePrenom: inscription.stagiaires.prenom,
    stagiaireNom: inscription.stagiaires.nom,
  })
}

export async function uploadAttestationPdfToStorage(
  storageKey: string,
  pdfBytes: Uint8Array | Buffer,
  previousUrl?: string | null
): Promise<string> {
  const previousKey = previousUrl ? extractAttestationStorageKeyFromUrl(previousUrl) : null
  if (previousKey && previousKey !== storageKey) {
    await supabaseAdmin.storage.from('attestations').remove([previousKey])
  }

  const buffer = Buffer.isBuffer(pdfBytes) ? pdfBytes : Buffer.from(pdfBytes)

  const { error: uploadError } = await supabaseAdmin.storage
    .from('attestations')
    .upload(storageKey, buffer, {
      contentType: 'application/pdf',
      upsert: true,
    })

  if (uploadError) {
    throw uploadError
  }

  const { data: urlData } = supabaseAdmin.storage.from('attestations').getPublicUrl(storageKey)
  return urlData.publicUrl
}

export async function generateAttestationBytes(
  inscription: InscriptionForAttestation
): Promise<Uint8Array> {
  return generateAttestationPDF(buildAttestationData(inscription))
}

export async function saveAttestationForInscription(
  inscription: InscriptionForAttestation,
  pdfBytes: Uint8Array
): Promise<string> {
  const { data: existingRow } = await supabaseAdmin
    .from('inscriptions')
    .select('attestation_url')
    .eq('id', inscription.id)
    .maybeSingle()

  const previousUrl = existingRow?.attestation_url ?? null
  const storageKey = getAttestationStorageKey(inscription)
  const attestationUrl = await uploadAttestationPdfToStorage(storageKey, pdfBytes, previousUrl)

  const { error: updateError } = await supabaseAdmin
    .from('inscriptions')
    .update({
      attestation_url: attestationUrl,
      attestation_delivree: true,
      date_attestation: new Date().toISOString(),
    })
    .eq('id', inscription.id)

  if (updateError) {
    await supabaseAdmin.storage.from('attestations').remove([storageKey])
    throw updateError
  }

  return attestationUrl
}
