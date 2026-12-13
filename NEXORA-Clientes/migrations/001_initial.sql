CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS app_users (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name VARCHAR(160) NOT NULL,
 email VARCHAR(254) NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS app_sessions (
 token_hash CHAR(64) PRIMARY KEY, user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
 expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS app_sessions_expiry_idx ON app_sessions(expires_at);
CREATE TABLE IF NOT EXISTS companies (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name VARCHAR(180) NOT NULL,
 document VARCHAR(24) NOT NULL DEFAULT '', website VARCHAR(240) NOT NULL DEFAULT '',
 industry VARCHAR(100) NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS companies_name_idx ON companies(name);
CREATE TABLE IF NOT EXISTS contacts (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
 name VARCHAR(160) NOT NULL, email VARCHAR(254) NOT NULL DEFAULT '', phone VARCHAR(40) NOT NULL DEFAULT '',
 role VARCHAR(100) NOT NULL DEFAULT '', source VARCHAR(80) NOT NULL DEFAULT 'Indicação',
 status VARCHAR(24) NOT NULL DEFAULT 'Lead' CHECK(status IN ('Lead','Qualificado','Cliente','Inativo')),
 notes TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS contacts_name_idx ON contacts(name);
CREATE INDEX IF NOT EXISTS contacts_status_idx ON contacts(status);
CREATE TABLE IF NOT EXISTS opportunities (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE RESTRICT,
 title VARCHAR(180) NOT NULL, value NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK(value>=0),
 stage VARCHAR(24) NOT NULL DEFAULT 'Prospecção' CHECK(stage IN ('Prospecção','Qualificação','Proposta','Negociação','Ganha','Perdida')),
 probability SMALLINT NOT NULL DEFAULT 10 CHECK(probability BETWEEN 0 AND 100),
 expected_close DATE, notes TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS opportunities_stage_idx ON opportunities(stage);
CREATE TABLE IF NOT EXISTS activities (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
 opportunity_id UUID REFERENCES opportunities(id) ON DELETE SET NULL,
 kind VARCHAR(24) NOT NULL CHECK(kind IN ('Ligação','E-mail','Reunião','Mensagem','Nota')),
 subject VARCHAR(180) NOT NULL, details TEXT NOT NULL DEFAULT '', happened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS activities_contact_idx ON activities(contact_id,happened_at DESC);
CREATE TABLE IF NOT EXISTS tasks (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
 opportunity_id UUID REFERENCES opportunities(id) ON DELETE SET NULL,
 title VARCHAR(180) NOT NULL, description TEXT NOT NULL DEFAULT '',
 due_at TIMESTAMPTZ, priority VARCHAR(12) NOT NULL DEFAULT 'Média' CHECK(priority IN ('Baixa','Média','Alta')),
 status VARCHAR(16) NOT NULL DEFAULT 'Pendente' CHECK(status IN ('Pendente','Concluída')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS tasks_due_idx ON tasks(status,due_at);