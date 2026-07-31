-- Questionnaire de satisfaction stagiaire (réponses JSON + date de soumission)

ALTER TABLE inscriptions
  ADD COLUMN IF NOT EXISTS questionnaire_reponses JSONB,
  ADD COLUMN IF NOT EXISTS questionnaire_submitted_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_inscriptions_questionnaire_submitted
  ON inscriptions (questionnaire_submitted_at DESC)
  WHERE questionnaire_submitted_at IS NOT NULL;

COMMENT ON COLUMN inscriptions.questionnaire_reponses IS
  'Réponses au questionnaire de satisfaction (clés = ids définis dans lib/formationQuestionnaire.ts)';

COMMENT ON COLUMN inscriptions.questionnaire_submitted_at IS
  'Date/heure de soumission du questionnaire par le stagiaire (lien public)';
