-- Script pour normaliser les noms d'entreprises existantes
-- À exécuter dans Supabase SQL Editor
-- Ce script regroupe les entreprises avec des variations de casse

-- Fonction pour normaliser un nom d'entreprise
CREATE OR REPLACE FUNCTION normalize_entreprise_name(entreprise_name TEXT)
RETURNS TEXT AS $$
BEGIN
  IF entreprise_name IS NULL OR TRIM(entreprise_name) = '' THEN
    RETURN NULL;
  END IF;
  
  -- Nettoyer et normaliser
  RETURN INITCAP(LOWER(TRIM(REGEXP_REPLACE(entreprise_name, '\s+', ' ', 'g'))));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Mettre à jour toutes les entreprises avec la version normalisée
UPDATE stagiaires
SET entreprise = normalize_entreprise_name(entreprise)
WHERE entreprise IS NOT NULL;

-- Optionnel : Afficher les entreprises normalisées
-- SELECT DISTINCT entreprise FROM stagiaires WHERE entreprise IS NOT NULL ORDER BY entreprise;

-- Nettoyer la fonction si nécessaire (décommenter pour supprimer)
-- DROP FUNCTION IF EXISTS normalize_entreprise_name(TEXT);
