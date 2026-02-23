# CRM Formation

Application de gestion des formations : stagiaires, modules, sessions, attestations et feuilles d'émargement.

## Stack

- **Next.js 14** (App Router)
- **Supabase** (base de données + auth + storage)
- **Tailwind CSS**

## Démarrage en local

```bash
npm install
cp .env.example .env.local
# Remplir .env.local avec vos clés Supabase
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000).

## Déploiement Vercel

Voir [DEPLOYMENT_CHECKLIST.md](./DEPLOYMENT_CHECKLIST.md) pour la checklist complète.

1. Créer un projet sur [vercel.com](https://vercel.com) et importer ce dépôt
2. Configurer les variables d'environnement (Supabase URL, anon key, service role key)
3. Exécuter `supabase/enable_rls_protect_data.sql` dans Supabase avant le premier déploiement
