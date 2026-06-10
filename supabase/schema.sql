-- Extension UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Table stagiaires
CREATE TABLE IF NOT EXISTS stagiaires (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nom TEXT NOT NULL,
    prenom TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    date_naissance DATE,
    sexe TEXT,
    telephone TEXT,
    niveau_etude TEXT,
    entreprise TEXT,
    fonction TEXT NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table modules
CREATE TABLE IF NOT EXISTS modules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    titre TEXT NOT NULL,
    code VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    duree INTEGER NOT NULL,
    programme_pdf_url TEXT,
    prix DECIMAL(10,2),
    prerequis TEXT,
    objectifs TEXT,
    contenu TEXT,
    duree_validite INTEGER,
    actif BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table formateurs
CREATE TABLE IF NOT EXISTS formateurs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nom VARCHAR(255) NOT NULL,
    prenom VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    telephone VARCHAR(50),
    specialite TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table sessions
CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    module_id UUID NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
    date_debut TIMESTAMP WITH TIME ZONE NOT NULL,
    date_fin TIMESTAMP WITH TIME ZONE NOT NULL,
    lieu TEXT NOT NULL,
    formateur_id UUID REFERENCES formateurs(id) ON DELETE SET NULL,
    places_max INTEGER DEFAULT 12,
    places_disponibles INTEGER DEFAULT 12,
    statut VARCHAR(50) DEFAULT 'planifiee',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table inscriptions
CREATE TABLE IF NOT EXISTS inscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    stagiaire_id UUID NOT NULL REFERENCES stagiaires(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    statut TEXT DEFAULT 'inscrit',
    date_inscription TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    presence_confirmee BOOLEAN DEFAULT false,
    date_presence TIMESTAMP WITH TIME ZONE,
    attestation_url TEXT,
    attestation_delivree BOOLEAN DEFAULT false,
    date_attestation TIMESTAMP WITH TIME ZONE,
    date_fin_validite TIMESTAMP WITH TIME ZONE,
    evaluation INTEGER CHECK (evaluation >= 1 AND evaluation <= 10),
    commentaire TEXT,
    notes TEXT,
    token_evaluation VARCHAR(255) UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(stagiaire_id, session_id)
);

-- Index pour performance
CREATE INDEX IF NOT EXISTS idx_stagiaires_email ON stagiaires(email);
CREATE INDEX IF NOT EXISTS idx_modules_code ON modules(code);
CREATE INDEX IF NOT EXISTS idx_sessions_date_debut ON sessions(date_debut);
CREATE INDEX IF NOT EXISTS idx_sessions_module_id ON sessions(module_id);
CREATE INDEX IF NOT EXISTS idx_inscriptions_stagiaire_id ON inscriptions(stagiaire_id);
CREATE INDEX IF NOT EXISTS idx_inscriptions_session_id ON inscriptions(session_id);
CREATE INDEX IF NOT EXISTS idx_inscriptions_token_evaluation ON inscriptions(token_evaluation);
CREATE INDEX IF NOT EXISTS idx_inscriptions_date_fin_validite ON inscriptions(date_fin_validite);

-- Fonction pour mettre à jour updated_at automatiquement
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers pour updated_at
CREATE TRIGGER update_stagiaires_updated_at BEFORE UPDATE ON stagiaires
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_modules_updated_at BEFORE UPDATE ON modules
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_formateurs_updated_at BEFORE UPDATE ON formateurs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sessions_updated_at BEFORE UPDATE ON sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_inscriptions_updated_at BEFORE UPDATE ON inscriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Fonction pour calculer places_disponibles automatiquement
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

-- Trigger pour mettre à jour places_disponibles lors d'une inscription
CREATE TRIGGER update_places_on_inscription AFTER INSERT OR UPDATE OR DELETE ON inscriptions
    FOR EACH ROW EXECUTE FUNCTION update_places_disponibles();
