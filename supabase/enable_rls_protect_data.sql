-- =============================================================================
-- SÉCURITÉ DÉPLOIEMENT : Activer RLS pour protéger les données Supabase
-- =============================================================================
-- Sans RLS, quiconque possède la clé ANON (exposée côté client) pourrait
-- accéder directement aux données via l'API Supabase.
--
-- Ce script active RLS et BLOQUE tout accès direct aux tables de données
-- pour les rôles anon et authenticated. Seul le service_role (utilisé par
-- vos API routes côté serveur) peut accéder aux données.
--
-- À exécuter dans Supabase SQL Editor AVANT le déploiement.
-- =============================================================================

-- Activer RLS sur toutes les tables de données
ALTER TABLE stagiaires ENABLE ROW LEVEL SECURITY;
ALTER TABLE modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE formateurs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE inscriptions ENABLE ROW LEVEL SECURITY;

-- Bloquer tout accès pour anon et authenticated (aucune politique = tout refusé)
-- Le service_role BYPASSE RLS, donc vos API routes continueront de fonctionner.

-- Si la table profiles existe (pour le prénom du dashboard), autoriser les users à lire leur propre profil
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'profiles') THEN
    EXECUTE 'ALTER TABLE profiles ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Users can read own profile" ON profiles';
    EXECUTE 'CREATE POLICY "Users can read own profile" ON profiles FOR SELECT USING (auth.uid() = id)';
  END IF;
END $$;
