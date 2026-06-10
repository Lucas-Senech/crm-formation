-- Plafonner les sessions existantes à 12 places maximum
UPDATE sessions
SET places_max = 12
WHERE places_max > 12;

-- Recalculer les places disponibles
UPDATE sessions s
SET places_disponibles = GREATEST(0, s.places_max - (
  SELECT COUNT(*)::integer
  FROM inscriptions i
  WHERE i.session_id = s.id
));
