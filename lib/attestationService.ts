import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { supabaseAdmin } from './supabase'
import { generateAttestationPDF } from './generateAttestation'
import { getAttestationOptionalText, type AttestationData } from './attestationPositions'

export const INSCRIPTION_ATTESTATION_SELECT = `
  id,
  presence_confirmee,
  attestation_delivree,
  stagiaires (
    nom,
    prenom,
    email,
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

  if (!stagiaires?.nom || !sessionsRaw?.date) return null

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

export function getAttestationFilename(inscription: InscriptionForAttestation): string {
  const moduleCode = inscription.sessions.modules?.code || 'formation'
  return `attestation-${inscription.stagiaires.nom}-${inscription.stagiaires.prenom}-${moduleCode}-${Date.now()}.pdf`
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
  const filename = getAttestationFilename(inscription)
  const buffer = Buffer.from(pdfBytes)

  const { error: uploadError } = await supabaseAdmin.storage
    .from('attestations')
    .upload(filename, buffer, {
      contentType: 'application/pdf',
      upsert: false,
    })

  if (uploadError) {
    throw uploadError
  }

  const { data: urlData } = supabaseAdmin.storage.from('attestations').getPublicUrl(filename)
  const attestationUrl = urlData.publicUrl

  const { error: updateError } = await supabaseAdmin
    .from('inscriptions')
    .update({
      attestation_url: attestationUrl,
      attestation_delivree: true,
      date_attestation: new Date().toISOString(),
    })
    .eq('id', inscription.id)

  if (updateError) {
    await supabaseAdmin.storage.from('attestations').remove([filename])
    throw updateError
  }

  return attestationUrl
}
