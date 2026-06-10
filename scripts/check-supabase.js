/**
 * Script de diagnostic Supabase
 * Vérifie la connexion et la configuration Supabase
 */

const { createClient } = require('@supabase/supabase-js')
require('dotenv').config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

console.log('🔍 Diagnostic Supabase\n')

// Vérification des variables d'environnement
console.log('1. Vérification des variables d\'environnement:')
console.log(`   NEXT_PUBLIC_SUPABASE_URL: ${supabaseUrl ? '✅ Défini' : '❌ Manquant'}`)
console.log(`   NEXT_PUBLIC_SUPABASE_ANON_KEY: ${supabaseKey ? '✅ Défini' : '❌ Manquant'}`)
console.log(`   SUPABASE_SERVICE_ROLE_KEY: ${serviceRoleKey ? '✅ Défini' : '❌ Manquant'}\n`)

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Variables d\'environnement manquantes. Vérifiez votre fichier .env.local')
  process.exit(1)
}

// Test de connexion
const supabase = createClient(supabaseUrl, supabaseKey)

console.log('2. Test de connexion:')
supabase
  .from('stagiaires')
  .select('id', { count: 'exact', head: true })
  .then(({ error, count }) => {
    if (error) {
      console.error(`   ❌ Erreur de connexion: ${error.message}`)
      console.error(`   Code: ${error.code}`)
      console.error(`   Détails: ${error.details || 'N/A'}`)
      process.exit(1)
    } else {
      console.log(`   ✅ Connexion réussie`)
      console.log(`   Nombre de stagiaires: ${count || 0}\n`)
    }
  })
  .catch(error => {
    console.error(`   ❌ Erreur: ${error.message}`)
    process.exit(1)
  })

// Vérification des tables
console.log('3. Vérification des tables:')
const tables = ['stagiaires', 'modules', 'formateurs', 'sessions', 'inscriptions']

Promise.all(
  tables.map(table =>
    supabase
      .from(table)
      .select('id', { count: 'exact', head: true })
      .then(({ error, count }) => ({
        table,
        exists: !error,
        count: count || 0,
        error: error?.message,
      }))
  )
).then(results => {
  results.forEach(({ table, exists, count, error }) => {
    if (exists) {
      console.log(`   ✅ ${table}: ${count} enregistrements`)
    } else {
      console.log(`   ❌ ${table}: ${error}`)
    }
  })
  console.log('\n✅ Diagnostic terminé')
})
