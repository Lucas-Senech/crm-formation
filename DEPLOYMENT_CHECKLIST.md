# Checklist de déploiement

## 1. Clés et variables d'environnement

- [ ] **Ne jamais commiter** `.env` ou `.env.local` (déjà dans `.gitignore`)
- [ ] Sur Vercel : Settings → Environment Variables → ajouter :
  - `NEXT_PUBLIC_SUPABASE_URL` (Production, Preview, Development)
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Production, Preview, Development)
  - `SUPABASE_SERVICE_ROLE_KEY` (Production, Preview, Development) — marquer comme **Sensitive**
- [ ] Utiliser `.env.example` comme référence (placeholders uniquement)

## 2. Sécurité Supabase (obligatoire)

- [ ] Exécuter `supabase/enable_rls_protect_data.sql` dans le SQL Editor de Supabase
- [ ] Cela bloque l'accès direct aux données (seul le service_role via vos API peut accéder)

## 3. Vercel (déploiement)

- [ ] Créer un projet sur [vercel.com](https://vercel.com)
- [ ] Importer le dépôt GitHub
- [ ] Configurer les variables d'environnement (étape 1)
- [ ] Déployer — Vercel détecte automatiquement Next.js

## 4. Vérifications avant déploiement

- [ ] `npm run build` réussit sans erreur
- [ ] Templates PDF : `public/attestation_template.pdf`, `public/emargement_template.pdf`
- [ ] Bucket Supabase `attestations` existe (voir `supabase/create_attestations_bucket.sql`)
