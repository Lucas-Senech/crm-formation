-- Colonnes manquantes sur la table stagiaires (présentes dans schema.sql mais non migrées)
ALTER TABLE stagiaires ADD COLUMN IF NOT EXISTS date_naissance DATE;
ALTER TABLE stagiaires ADD COLUMN IF NOT EXISTS sexe TEXT;
ALTER TABLE stagiaires ADD COLUMN IF NOT EXISTS telephone TEXT;
ALTER TABLE stagiaires ADD COLUMN IF NOT EXISTS niveau_etude TEXT;
