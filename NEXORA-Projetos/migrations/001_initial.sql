CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS projects (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name VARCHAR(160) NOT NULL, description TEXT NOT NULL DEFAULT '',
 owner VARCHAR(120) NOT NULL DEFAULT '', status VARCHAR(20) NOT NULL DEFAULT 'Planejado' CHECK(status IN ('Planejado','Em andamento','Pausado','Concluído')),
 priority VARCHAR(12) NOT NULL DEFAULT 'Média' CHECK(priority IN ('Baixa','Média','Alta','Crítica')),
 start_date DATE, due_date DATE, color VARCHAR(7) NOT NULL DEFAULT '#64748b' CHECK(color ~ '^#[0-9A-Fa-f]{6}$'),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CHECK(due_date IS NULL OR start_date IS NULL OR due_date >= start_date)
);
CREATE INDEX IF NOT EXISTS projects_status_idx ON projects(status,updated_at DESC);
CREATE TABLE IF NOT EXISTS tasks (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 title VARCHAR(200) NOT NULL, description TEXT NOT NULL DEFAULT '', assignee VARCHAR(120) NOT NULL DEFAULT '',
 status VARCHAR(20) NOT NULL DEFAULT 'A fazer' CHECK(status IN ('A fazer','Em andamento','Em revisão','Concluída')),
 priority VARCHAR(12) NOT NULL DEFAULT 'Média' CHECK(priority IN ('Baixa','Média','Alta','Crítica')),
 due_date DATE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS tasks_project_idx ON tasks(project_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS tasks_due_idx ON tasks(due_date) WHERE status <> 'Concluída';