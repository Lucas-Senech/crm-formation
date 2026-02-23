-- Script pour ajouter le champ duree_unite à la table modules
-- À exécuter dans Supabase SQL Editor

-- Ajouter la colonne duree_unite
ALTER TABLE modules 
ADD COLUMN IF NOT EXISTS duree_unite VARCHAR(10) DEFAULT 'minutes' CHECK (duree_unite IN ('heures', 'minutes'));

-- Mettre à jour les valeurs existantes pour qu'elles soient en minutes par défaut
-- Si vous avez des données existantes en heures, vous devrez les convertir manuellement
UPDATE modules 
SET duree_unite = 'minutes' 
WHERE duree_unite IS NULL;

-- Commentaire sur la colonne
COMMENT ON COLUMN modules.duree_unite IS 'Unité de la durée: heures ou minutes. La valeur stockée dans duree est toujours en minutes.';
