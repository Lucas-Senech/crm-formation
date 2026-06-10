# CRM Formation - Ringenwald Incendie

Application web complète de gestion de formations pour Ringenwald Incendie.

## 🚀 Démarrage rapide

### Prérequis

- Node.js 18+ et npm
- Un compte Supabase (gratuit sur [supabase.com](https://supabase.com))

### Installation

1. **Cloner et installer les dépendances**
   ```bash
   npm install
   ```

2. **Configurer Supabase**
   - Créer un projet sur [supabase.com](https://supabase.com)
   - Récupérer les clés dans Settings > API
   - Créer un fichier `.env.local` à la racine :
     ```env
     NEXT_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
     NEXT_PUBLIC_SUPABASE_ANON_KEY=votre_cle_anon
     SUPABASE_SERVICE_ROLE_KEY=votre_cle_service_role
     ```

3. **Créer la base de données**
   - Aller dans Supabase > SQL Editor
   - Exécuter le contenu de `supabase/schema.sql`

4. **Lancer l'application**
   ```bash
   npm run dev
   ```

5. **Accéder à l'application**
   Ouvrir [http://localhost:3000](http://localhost:3000)

## 📁 Structure du projet

```
├── app/                    # Pages Next.js (App Router)
│   ├── api/               # Routes API
│   ├── dashboard/         # Page dashboard
│   ├── stagiaires/        # Gestion stagiaires
│   ├── modules/           # Gestion modules
│   └── sessions/          # Gestion sessions
├── components/            # Composants React réutilisables
├── lib/                   # Utilitaires (Supabase, PDF)
├── supabase/              # Schéma SQL
└── public/                # Fichiers statiques
```

## 🎯 Fonctionnalités

- ✅ Gestion complète des stagiaires (CRUD, import CSV)
- ✅ Gestion des modules de formation
- ✅ Gestion des sessions de formation
- ✅ Gestion des inscriptions
- ✅ Gestion des présences
- ✅ Génération de PDF (attestations, feuilles d'émargement)
- ✅ Système d'évaluations par token
- ✅ Dashboard avec statistiques et alertes
- ✅ Alertes de recyclage automatiques

## 🔧 Scripts disponibles

- `npm run dev` - Lancer en mode développement
- `npm run build` - Construire pour la production
- `npm run start` - Lancer en mode production
- `npm run lint` - Vérifier le code

## 📚 Documentation

- [Documentation RLS Supabase](docs/SUPABASE_RLS.md)
- [Documentation Import Excel](docs/IMPORT_EXCEL.md)

## 🔐 Sécurité

- Les clés API sont stockées dans `.env.local` (jamais commitées)
- `SUPABASE_SERVICE_ROLE_KEY` est utilisée uniquement côté serveur
- Validation de tous les inputs côté serveur
- Gestion sécurisée des uploads de fichiers

## 🛠️ Technologies

- **Next.js 14** avec App Router
- **TypeScript**
- **Supabase** (PostgreSQL)
- **Tailwind CSS** (thème sombre)
- **jsPDF** pour la génération de PDF
- **Lucide React** pour les icônes

## 📝 Notes

- En développement, il est recommandé de désactiver RLS dans Supabase
- Les fichiers uploadés sont stockés dans `public/attestations/`
- Le script `scripts/check-supabase.js` permet de diagnostiquer la connexion Supabase

## 🆘 Support

Pour toute question, consultez :
- [Documentation Next.js](https://nextjs.org/docs)
- [Documentation Supabase](https://supabase.com/docs)
