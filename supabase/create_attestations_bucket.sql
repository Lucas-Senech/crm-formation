-- Script pour créer le bucket Supabase Storage pour les attestations
-- À exécuter dans Supabase SQL Editor

-- Créer le bucket 'attestations' s'il n'existe pas
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'attestations',
  'attestations',
  true, -- Public pour permettre l'accès direct aux fichiers
  10485760, -- 10MB max
  ARRAY['application/pdf'] -- Seulement les PDF
)
ON CONFLICT (id) DO NOTHING;

-- Note: Les politiques de stockage doivent être créées via l'interface Supabase
-- ou via l'API REST. Voici les politiques recommandées :
-- 
-- 1. Politique pour permettre l'upload (authenticated users via API)
--    - Type: INSERT
--    - Target roles: authenticated
--    - USING expression: bucket_id = 'attestations'
--    - WITH CHECK expression: bucket_id = 'attestations'
--
-- 2. Politique pour permettre la lecture publique
--    - Type: SELECT
--    - Target roles: public
--    - USING expression: bucket_id = 'attestations'
--
-- 3. Politique pour permettre la suppression (authenticated users via API)
--    - Type: DELETE
--    - Target roles: authenticated
--    - USING expression: bucket_id = 'attestations'
--
-- Pour créer ces politiques, allez dans Supabase Dashboard > Storage > Policies
-- ou utilisez l'API REST de Supabase
