-- Réponses anonymes au questionnaire (liées à la session, sans identité stagiaire)

CREATE TABLE IF NOT EXISTS questionnaire_reponses_anonymes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  token VARCHAR(255) NOT NULL UNIQUE,
  evaluation INTEGER CHECK (evaluation >= 1 AND evaluation <= 5),
  questionnaire_reponses JSONB,
  questionnaire_submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_qra_session_id
  ON questionnaire_reponses_anonymes (session_id);

CREATE INDEX IF NOT EXISTS idx_qra_token
  ON questionnaire_reponses_anonymes (token);

CREATE INDEX IF NOT EXISTS idx_qra_submitted
  ON questionnaire_reponses_anonymes (questionnaire_submitted_at DESC)
  WHERE questionnaire_submitted_at IS NOT NULL;

COMMENT ON TABLE questionnaire_reponses_anonymes IS
  'Questionnaires de satisfaction anonymes — rattachés à la session (client/formation), sans nom stagiaire';
