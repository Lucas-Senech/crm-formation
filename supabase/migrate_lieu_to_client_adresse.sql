-- Script pour remplacer le champ "lieu" par "client" et "adresse"
-- À exécuter dans Supabase SQL Editor

-- 1. Ajouter les nouvelles colonnes
ALTER TABLE sessions 
ADD COLUMN IF NOT EXISTS client TEXT,
ADD COLUMN IF NOT EXISTS adresse TEXT;

-- 2. Migrer les données existantes (si lieu contient des données)
-- Si lieu contient une adresse complète, on peut essayer de la séparer
-- Sinon, on met lieu dans client et on laisse adresse vide
UPDATE sessions 
SET client = COALESCE(lieu, ''),
    adresse = ''
WHERE client IS NULL AND lieu IS NOT NULL;

-- 3. Optionnel : Supprimer l'ancienne colonne lieu (décommenter si vous êtes sûr)
-- ALTER TABLE sessions DROP COLUMN IF EXISTS lieu;

-- 4. Vérifier les données
-- SELECT id, client, adresse, lieu FROM sessions LIMIT 10;
