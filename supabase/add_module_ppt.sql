-- Ajout d'une colonne pour stocker le lien du PowerPoint de chaque module
-- À exécuter dans le SQL Editor de Supabase

ALTER TABLE modules
ADD COLUMN IF NOT EXISTS programme_ppt_url TEXT;

