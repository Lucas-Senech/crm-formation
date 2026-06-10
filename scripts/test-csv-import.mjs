/**
 * Script de test pour vérifier le parsing CSV.
 * Exécuter : node scripts/test-csv-import.mjs
 */
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))

// Copie simplifiée de parseCSVString et normalizeStagiaireRow
const COLUMN_MAPPING = {
  nom: 'nom', name: 'nom', lastname: 'nom', nom_contact: 'nom',
  prenom: 'prenom', firstname: 'prenom',
  entreprise: 'entreprise', company: 'entreprise', societe: 'entreprise', raison_sociale: 'entreprise',
  fonction: 'fonction', poste: 'fonction', job: 'fonction',
  notes: 'notes', note: 'notes',
}

function headerToKey(header) {
  const n = header.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
    .replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '')
  return COLUMN_MAPPING[n] ?? n
}

function parseCSVLine(line, delimiter) {
  const out = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') inQuotes = !inQuotes
    else if (!inQuotes && c === delimiter) {
      out.push(current.trim())
      current = ''
    } else current += c
  }
  out.push(current.trim())
  return out
}

function parseCSVString(text) {
  if (!text?.trim()) return []
  let s = text
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1)
  const lines = s.split(/\r\n|\r|\n/).filter((l) => l.trim() !== '')
  if (lines.length < 2) return []
  const first = lines[0]
  const delimiter = (first.match(/;/g)?.length ?? 0) >= (first.match(/,/g)?.length ?? 0) && first.includes(';') ? ';' : ','
  const rawHeaders = parseCSVLine(first, delimiter)
  const headerKeys = rawHeaders.map((h) => headerToKey(h))
  const rows = []
  for (let i = 1; i < lines.length; i++) {
    const cells = parseCSVLine(lines[i], delimiter)
    const row = {}
    rawHeaders.forEach((_, j) => {
      const key = headerKeys[j] || `col_${j}`
      row[key] = (cells[j] ?? '').trim()
    })
    rows.push(row)
  }
  return rows
}

const sampleCSV = `Nom;Prénom;Entreprise;Fonction;Notes
"Dures";"Albert";"Kaouet";"Gérant";""
"Petri";"Meulin";"Kaouet";"Technicien";"Mobilité réduite"`

console.log('=== Test parsing CSV (sample) ===')
const rows = parseCSVString(sampleCSV)
console.log('Lignes parsées:', rows.length)
console.log('Clés de la 1ère ligne:', Object.keys(rows[0] || {}))
console.log('Données:', JSON.stringify(rows, null, 2))

const valid = rows.filter((r) => r.nom && r.prenom)
console.log('\nLignes valides (nom+prénom):', valid.length)
