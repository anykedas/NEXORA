CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS categories(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name VARCHAR(100) NOT NULL,
 kind VARCHAR(12) NOT NULL CHECK(kind IN('receita','despesa')),
 color VARCHAR(7) NOT NULL DEFAULT '#64748b', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(name,kind)
);
CREATE TABLE IF NOT EXISTS accounts(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name VARCHAR(120) NOT NULL UNIQUE,
 kind VARCHAR(20) NOT NULL DEFAULT 'corrente' CHECK(kind IN('corrente','poupanca','dinheiro','carteira')),
 opening_balance_cents BIGINT NOT NULL DEFAULT 0 CHECK(opening_balance_cents>=0),
 active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS entries(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), description VARCHAR(180) NOT NULL,
 kind VARCHAR(12) NOT NULL CHECK(kind IN('receita','despesa')),
 amount_cents BIGINT NOT NULL CHECK(amount_cents>0),
 counterparty VARCHAR(160) NOT NULL DEFAULT '', category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
 account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
 due_date DATE NOT NULL, status VARCHAR(12) NOT NULL DEFAULT 'aberto' CHECK(status IN('aberto','pago','cancelado')),
 paid_at DATE, notes VARCHAR(2000) NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CHECK((status='pago' AND paid_at IS NOT NULL AND account_id IS NOT NULL) OR (status<>'pago' AND paid_at IS NULL))
);
CREATE INDEX IF NOT EXISTS entries_due_idx ON entries(due_date,status,kind);
CREATE INDEX IF NOT EXISTS entries_paid_idx ON entries(paid_at,kind) WHERE status='pago';
INSERT INTO categories(name,kind,color) VALUES
 ('Vendas','receita','#16a36a'),('Serviços','receita','#0d9488'),('Outras receitas','receita','#64748b'),
 ('Fornecedores','despesa','#e08a36'),('Pessoal','despesa','#d97777'),('Infraestrutura','despesa','#8b7bd8'),('Impostos','despesa','#64748b'),('Outras despesas','despesa','#64748b')
ON CONFLICT(name,kind) DO NOTHING;
INSERT INTO accounts(name,kind,opening_balance_cents) VALUES('Conta principal','corrente',0) ON CONFLICT(name) DO NOTHING;