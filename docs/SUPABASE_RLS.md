# Documentation Row Level Security (RLS)

## Configuration RLS pour Supabase

### Développement

En développement, il est recommandé de **désactiver RLS** pour simplifier le développement.

Pour désactiver RLS sur toutes les tables :

```sql
ALTER TABLE stagiaires DISABLE ROW LEVEL SECURITY;
ALTER TABLE modules DISABLE ROW LEVEL SECURITY;
ALTER TABLE formateurs DISABLE ROW LEVEL SECURITY;
ALTER TABLE sessions DISABLE ROW LEVEL SECURITY;
ALTER TABLE inscriptions DISABLE ROW LEVEL SECURITY;
```

### Production

En production, activez RLS et créez des politiques appropriées selon vos besoins d'authentification.

#### Exemple de politiques RLS (à adapter selon vos besoins)

```sql
-- Activer RLS
ALTER TABLE stagiaires ENABLE ROW LEVEL SECURITY;
ALTER TABLE modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE formateurs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE inscriptions ENABLE ROW LEVEL SECURITY;

-- Exemple : Permettre la lecture à tous les utilisateurs authentifiés
CREATE POLICY "Allow read for authenticated users" ON stagiaires
  FOR SELECT USING (auth.role() = 'authenticated');

-- Exemple : Permettre l'écriture uniquement aux administrateurs
CREATE POLICY "Allow write for admins" ON stagiaires
  FOR ALL USING (auth.role() = 'authenticated' AND auth.jwt() ->> 'role' = 'admin');
```

**Note importante** : L'application utilise `SUPABASE_SERVICE_ROLE_KEY` dans les routes API, ce qui contourne RLS. Assurez-vous que ces routes sont bien protégées (par exemple, avec une authentification Next.js).
