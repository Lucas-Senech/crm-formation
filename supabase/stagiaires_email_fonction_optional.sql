-- Rendre email et fonction optionnels pour les stagiaires
ALTER TABLE stagiaires ALTER COLUMN email DROP NOT NULL;
ALTER TABLE stagiaires ALTER COLUMN fonction DROP NOT NULL;
