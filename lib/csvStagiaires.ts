/**
 * Parsing et normalisation CSV pour import stagiaires (liste ou inscription à une session).
 */

function parseCSVLine(line: string, delimiter: string): string[] {
  const out: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') {
      inQuotes = !inQuotes
    } else if (!inQuotes && c === delimiter) {
      out.push(current.trim())
      current = ''
    } else {
      current += c
    }
  }
  out.push(current.trim())
  return out
}

/** Convertit un en-tête CSV en clé normalisée (nom, prenom, entreprise, fonction, notes) */
function headerToKey(header: string): string {
  const n = header
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
  return COLUMN_MAPPING[n] ?? n
}

/** Parse un texte CSV : BOM retiré, délimiteur auto (; ou , ou tab), 1re ligne = en-têtes.
 * Les lignes sont retournées avec des clés normalisées (nom, prenom, entreprise, fonction, notes). */
export function parseCSVString(text: string): Record<string, string>[] {
  if (!text || !text.trim()) return []
  let s = text
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1)
  const lines = s.split(/\r\n|\r|\n/).filter((line) => line.trim() !== '')
  if (lines.length < 2) return []
  const first = lines[0]
  const delimiter =
    (first.match(/;/g)?.length ?? 0) >= (first.match(/,/g)?.length ?? 0) && first.includes(';')
      ? ';'
      : first.includes('\t')
        ? '\t'
        : ','
  const rawHeaders = parseCSVLine(first, delimiter)
  const headerKeys = rawHeaders.map((h) => headerToKey(h))
  const rows: Record<string, string>[] = []
  for (let i = 1; i < lines.length; i++) {
    const cells = parseCSVLine(lines[i], delimiter)
    const row: Record<string, string> = {}
    rawHeaders.forEach((_, j) => {
      const key = headerKeys[j] || `col_${j}`
      const val = cells[j] ?? ''
      row[key] = typeof val === 'string' ? val.trim() : String(val ?? '').trim()
    })
    rows.push(row)
  }
  return rows
}

const COLUMN_MAPPING: Record<string, string> = {
  nom: 'nom',
  name: 'nom',
  lastname: 'nom',
  nomdefamille: 'nom',
  nom_de_famille: 'nom',
  nom_contact: 'nom',
  prenom: 'prenom',
  firstname: 'prenom',
  prenomnom: 'prenom',
  prenom_nom: 'prenom',
  email: 'email',
  mail: 'email',
  courriel: 'email',
  telephone: 'telephone',
  tel: 'telephone',
  phone: 'telephone',
  portable: 'telephone',
  mobile: 'telephone',
  entreprise: 'entreprise',
  company: 'entreprise',
  societe: 'entreprise',
  raison_sociale: 'entreprise',
  fonction: 'fonction',
  poste: 'fonction',
  job: 'fonction',
  date_naissance: 'date_naissance',
  date_de_naissance: 'date_naissance',
  naissance: 'date_naissance',
  birthdate: 'date_naissance',
  sexe: 'sexe',
  gender: 'sexe',
  niveau_etude: 'niveau_etude',
  niveau_detude: 'niveau_etude',
  niveau: 'niveau_etude',
  education: 'niveau_etude',
  notes: 'notes',
  note: 'notes',
  commentaire: 'notes',
  comment: 'notes',
}

function normalizeKey(key: string): string {
  if (!key) return key
  return key
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
}

function pickFirst(obj: Record<string, unknown>, candidates: string[]): unknown {
  for (const c of candidates) {
    const v = obj[c]
    if (v != null && String(v).trim() !== '') return v
  }
  const keys = Object.keys(obj).filter((k) => obj[k] != null && String(obj[k]).trim() !== '')
  for (const k of keys) {
    const low = k.toLowerCase()
    if (candidates.some((c) => low.includes(c) || c.includes(low))) return obj[k]
  }
  return null
}

export interface NormalizedStagiaireRow {
  nom: string
  prenom: string
  entreprise: string
  fonction: string
  notes: string | null
}

/** Normalise une ligne (objet clé/valeur) vers le format stagiaire attendu par l'API */
export function normalizeStagiaireRow(row: Record<string, unknown>): NormalizedStagiaireRow {
  const normalized: Record<string, string | null> = {}
  Object.keys(row).forEach((key) => {
    if (!key) return
    const normalizedKey = normalizeKey(key)
    const targetKey = COLUMN_MAPPING[normalizedKey] ?? normalizedKey
    const value = row[key]
    normalized[targetKey] = value != null ? String(value).trim() || null : null
  })
  if (!normalized.nom || normalized.nom === '') {
    const v = pickFirst(row, ['nom', 'name', 'lastname', 'nom de famille', 'last name'])
    if (v != null) normalized.nom = String(v).trim()
  }
  if (!normalized.prenom || normalized.prenom === '') {
    const v = pickFirst(row, ['prenom', 'firstname', 'prénom', 'first name'])
    if (v != null) normalized.prenom = String(v).trim()
  }
  // Si on a un nom complet dans "nom" mais pas de prénom séparé, essayer de découper
  if ((!normalized.prenom || normalized.prenom === '') && normalized.nom) {
    const parts = String(normalized.nom).split(/\s+/).filter(Boolean)
    if (parts.length >= 2) {
      normalized.prenom = parts[0]
      normalized.nom = parts.slice(1).join(' ')
    }
  }
  // Tenter de remplir l'entreprise si absente (ex: "Raison sociale")
  if (!normalized.entreprise || normalized.entreprise === '') {
    const v = pickFirst(row, ['entreprise', 'raison sociale', 'societe', 'company'])
    if (v != null) normalized.entreprise = String(v).trim()
  }
  if (!normalized.fonction || normalized.fonction === '') {
    const v = pickFirst(row, ['fonction', 'poste', 'job'])
    if (v != null) normalized.fonction = String(v).trim()
  }
  return {
    nom: normalized.nom ?? '',
    prenom: normalized.prenom ?? '',
    entreprise: normalized.entreprise ?? 'Non spécifié',
    fonction: normalized.fonction ?? 'Non spécifié',
    notes: normalized.notes ?? null,
  }
}
