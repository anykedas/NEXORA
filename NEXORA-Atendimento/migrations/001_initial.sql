CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS tickets (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 code BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
 requester VARCHAR(160) NOT NULL,
 email VARCHAR(254) NOT NULL DEFAULT '',
 subject VARCHAR(200) NOT NULL,
 description TEXT NOT NULL,
 category VARCHAR(40) NOT NULL DEFAULT 'Dúvida' CHECK(category IN ('Dúvida','Incidente','Solicitação','Acesso','Financeiro')),
 priority VARCHAR(12) NOT NULL DEFAULT 'Média' CHECK(priority IN ('Baixa','Média','Alta','Crítica')),
 status VARCHAR(20) NOT NULL DEFAULT 'Aberto' CHECK(status IN ('Aberto','Em atendimento','Aguardando','Resolvido','Fechado')),
 assignee VARCHAR(160) NOT NULL DEFAULT '',
 channel VARCHAR(24) NOT NULL DEFAULT 'Portal' CHECK(channel IN ('Portal','E-mail','Telefone','WhatsApp','Interno')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 resolved_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS tickets_status_idx ON tickets(status,updated_at DESC);
CREATE INDEX IF NOT EXISTS tickets_priority_idx ON tickets(priority,created_at DESC);
CREATE TABLE IF NOT EXISTS ticket_comments (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
 author VARCHAR(160) NOT NULL,
 body TEXT NOT NULL,
 internal BOOLEAN NOT NULL DEFAULT FALSE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ticket_comments_ticket_idx ON ticket_comments(ticket_id,created_at);