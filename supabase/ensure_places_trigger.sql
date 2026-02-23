-- Script pour s'assurer que le trigger de mise à jour des places disponibles est actif
-- À exécuter dans Supabase SQL Editor si les places ne se mettent pas à jour automatiquement

-- Vérifier si le trigger existe
SELECT 
    trigger_name, 
    event_manipulation, 
    event_object_table, 
    action_statement
FROM information_schema.triggers
WHERE trigger_name = 'update_places_on_inscription';

-- Supprimer l'ancien trigger et la fonction s'ils existent
DROP TRIGGER IF EXISTS update_places_on_inscription ON inscriptions;
DROP FUNCTION IF EXISTS update_places_disponibles();

-- Recréer la fonction
CREATE OR REPLACE FUNCTION update_places_disponibles()
RETURNS TRIGGER AS $$
DECLARE
    v_session_id UUID;
BEGIN
    -- Déterminer la session_id selon le type d'opération
    IF TG_OP = 'DELETE' THEN
        v_session_id := OLD.session_id;
    ELSE
        v_session_id := NEW.session_id;
    END IF;

    -- Mettre à jour places_disponibles pour la session concernée
    UPDATE sessions
    SET places_disponibles = GREATEST(0, places_max - (
        SELECT COUNT(*) FROM inscriptions
        WHERE session_id = v_session_id
        AND statut IN ('inscrit', 'confirme')
    ))
    WHERE id = v_session_id;

    -- Retourner NEW pour INSERT/UPDATE, OLD pour DELETE
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$ language 'plpgsql';

-- Recréer le trigger
CREATE TRIGGER update_places_on_inscription 
    AFTER INSERT OR UPDATE OR DELETE ON inscriptions
    FOR EACH ROW EXECUTE FUNCTION update_places_disponibles();

-- Synchroniser toutes les sessions existantes
UPDATE sessions s
SET places_disponibles = GREATEST(0, s.places_max - (
    SELECT COUNT(*) FROM inscriptions i
    WHERE i.session_id = s.id
    AND i.statut IN ('inscrit', 'confirme')
));

-- Vérifier le résultat
SELECT 
    id,
    places_max,
    places_disponibles,
    (SELECT COUNT(*) FROM inscriptions WHERE session_id = sessions.id AND statut IN ('inscrit', 'confirme')) as inscriptions_count
FROM sessions
LIMIT 10;
