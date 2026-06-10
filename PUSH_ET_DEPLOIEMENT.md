# Push GitHub et déploiement Vercel

## Étape 1 : Créer le dépôt sur GitHub

1. Allez sur [github.com](https://github.com) et connectez-vous
2. Cliquez sur **New repository**
3. Nom du dépôt : `crm-formation` (ou autre)
4. **Ne cochez pas** "Add a README" (le projet en a déjà un)
5. Cliquez sur **Create repository**

## Étape 2 : Push vers GitHub

Dans le terminal, à la racine du projet :

```bash
git remote add origin https://github.com/VOTRE_USERNAME/crm-formation.git
git push -u origin main
```

Remplacez `VOTRE_USERNAME` par votre nom d'utilisateur GitHub.

Si vous utilisez SSH :
```bash
git remote add origin git@github.com:VOTRE_USERNAME/crm-formation.git
git push -u origin main
```

## Étape 3 : Déployer sur Vercel

1. Allez sur [vercel.com](https://vercel.com) et connectez-vous (avec GitHub)
2. Cliquez sur **Add New** → **Project**
3. Importez le dépôt `crm-formation`
4. **Avant de déployer**, cliquez sur **Environment Variables** et ajoutez :
   - `NEXT_PUBLIC_SUPABASE_URL` = votre URL Supabase
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = votre clé anon
   - `SUPABASE_SERVICE_ROLE_KEY` = votre clé service role (cochez **Sensitive**)
5. Cliquez sur **Deploy**

## Étape 4 : Configurer Supabase Auth (si besoin)

Si la connexion ne fonctionne pas après déploiement :

1. Supabase Dashboard → **Authentication** → **URL Configuration**
2. Ajoutez votre URL Vercel dans **Redirect URLs** : `https://votre-app.vercel.app/**`

## Étape 5 : Sécurité Supabase (obligatoire)

Avant d'utiliser l'app en production :

1. Ouvrez le [Dashboard Supabase](https://supabase.com/dashboard)
2. Allez dans **SQL Editor**
3. Copiez-collez le contenu de `supabase/enable_rls_protect_data.sql`
4. Exécutez le script

## Étape 6 : Vérification

Après le déploiement, votre app sera accessible à une URL du type :
`https://crm-formation-xxx.vercel.app`

- Connexion : même identifiants qu'en local (utilisateurs Supabase Auth)
- Toutes les fonctionnalités (stagiaires, sessions, attestations, etc.) fonctionnent comme en local
