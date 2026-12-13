CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS clients (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name VARCHAR(160) NOT NULL, phone VARCHAR(40) NOT NULL DEFAULT '', email VARCHAR(180) NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS services (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name VARCHAR(140) NOT NULL, duration_minutes INTEGER NOT NULL CHECK(duration_minutes BETWEEN 5 AND 600), price_cents INTEGER NOT NULL DEFAULT 0 CHECK(price_cents>=0), active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS appointments (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), client_id UUID NOT NULL REFERENCES clients(id), service_id UUID NOT NULL REFERENCES services(id), provider VARCHAR(120) NOT NULL DEFAULT '', starts_at TIMESTAMP NOT NULL, ends_at TIMESTAMP NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'Agendado' CHECK(status IN ('Agendado','Confirmado','Concluído','Cancelado','Não compareceu')), notes TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), CHECK(ends_at>starts_at)
);
CREATE INDEX IF NOT EXISTS appointments_start_idx ON appointments(starts_at,status);
CREATE INDEX IF NOT EXISTS appointments_client_idx ON appointments(client_id,starts_at DESC);