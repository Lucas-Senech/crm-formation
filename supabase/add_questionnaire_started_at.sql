-- Marque le début d'un questionnaire (1 créneau par inscription, max = nb inscrits)

ALTER TABLE inscriptions
  ADD COLUMN IF NOT EXISTS questionnaire_started_at TIMESTAMPTZ;

COMMENT ON COLUMN inscriptions.questionnaire_started_at IS
  'Horodatage du premier accès au questionnaire via le QR — 1 réponse max par inscription';
