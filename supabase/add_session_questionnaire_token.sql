-- Token public unique par session pour le QR code questionnaire (scan en fin de formation)

ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS questionnaire_token VARCHAR(255) UNIQUE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_questionnaire_token
  ON sessions (questionnaire_token)
  WHERE questionnaire_token IS NOT NULL;

COMMENT ON COLUMN sessions.questionnaire_token IS
  'Token du lien /evaluation/session/{token} — QR code affiché en fin de formation';
