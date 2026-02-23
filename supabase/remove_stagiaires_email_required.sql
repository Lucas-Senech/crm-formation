-- Rendre email nullable pour les stagiaires (modèle simplifié sans email)
ALTER TABLE stagiaires ALTER COLUMN email DROP NOT NULL;

-- Supprimer la contrainte UNIQUE si elle bloque les valeurs NULL en doublon
-- (PostgreSQL autorise plusieurs NULL dans une colonne UNIQUE)
-- Pas besoin de modifier UNIQUE, on garde l'unicité pour les emails renseignés
