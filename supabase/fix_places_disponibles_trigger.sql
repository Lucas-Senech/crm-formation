-- Script pour corriger le trigger de mise à jour des places disponibles
-- À exécuter dans Supabase SQL Editor

-- Supprimer l'ancien trigger et la fonction
DROP TRIGGER IF EXISTS update_places_on_inscription ON inscriptions;
DROP FUNCTION IF EXISTS update_places_disponibles();

-- Recréer la fonction améliorée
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

-- Mettre à jour toutes les sessions existantes pour synchroniser les places disponibles
UPDATE sessions s
SET places_disponibles = GREATEST(0, s.places_max - (
    SELECT COUNT(*) FROM inscriptions i
    WHERE i.session_id = s.id
    AND i.statut IN ('inscrit', 'confirme')
));
