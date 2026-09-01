-- ============================================================
-- CidadeAtiva - Schema PostgreSQL
-- Execute: psql -U postgres -d cidadeativa -f database/schema.sql
-- ============================================================

-- Forca codificacao UTF-8 na sessao
SET client_encoding = 'UTF8';

-- ------------------------------------------------------------
-- Status
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Status" (
  id        SERIAL PRIMARY KEY,
  nome      VARCHAR(50)  NOT NULL UNIQUE,
  cor       VARCHAR(20)  NOT NULL DEFAULT '#6B7280',
  criado_em TIMESTAMPTZ  DEFAULT NOW()
);

INSERT INTO "Status" (nome, cor) VALUES
  ('Pendente',    '#F59E0B'),
  ('Urgente',     '#EF4444'),
  ('Em Analise',  '#3B82F6'),
  ('Resolvido',   '#10B981')
ON CONFLICT (nome) DO NOTHING;

-- ------------------------------------------------------------
-- Categorias (sem emojis para evitar problemas de codificacao)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Categorias" (
  id        SERIAL PRIMARY KEY,
  nome      VARCHAR(100) NOT NULL UNIQUE,
  icone     VARCHAR(10)  DEFAULT '',
  criado_em TIMESTAMPTZ  DEFAULT NOW()
);

INSERT INTO "Categorias" (nome, icone) VALUES
  ('Buraco na Via',       ''),
  ('Lixo Acumulado',      ''),
  ('Enchente/Alagamento', ''),
  ('Iluminacao Publica',  ''),
  ('Vandalismo',          '')
ON CONFLICT (nome) DO NOTHING;

-- ------------------------------------------------------------
-- Bairros
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Bairros" (
  id        SERIAL PRIMARY KEY,
  nome      VARCHAR(100) NOT NULL,
  cidade    VARCHAR(100) NOT NULL DEFAULT 'Sao Paulo',
  estado    CHAR(2)      NOT NULL DEFAULT 'SP',
  criado_em TIMESTAMPTZ  DEFAULT NOW()
);

INSERT INTO "Bairros" (nome) VALUES
  ('Centro'),
  ('Vila Madalena'),
  ('Pinheiros'),
  ('Moema'),
  ('Lapa'),
  ('Ipiranga'),
  ('Santana'),
  ('Tatuape'),
  ('Santo Andre'),
  ('Sao Bernardo')
ON CONFLICT DO NOTHING;

-- ------------------------------------------------------------
-- Usuarios
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Usuarios" (
  id            SERIAL PRIMARY KEY,
  nome          VARCHAR(150) NOT NULL,
  email         VARCHAR(191) NOT NULL UNIQUE,
  senha_hash    VARCHAR(255) NOT NULL,
  papel         VARCHAR(20)  NOT NULL DEFAULT 'cidadao'
                  CHECK (papel IN ('cidadao','admin','super_admin')),
  avatar_url    VARCHAR(500),
  ultimo_acesso TIMESTAMPTZ  DEFAULT NULL,
  ultimo_ip     VARCHAR(45)  DEFAULT NULL,
  criado_em     TIMESTAMPTZ  DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ  DEFAULT NOW()
);

-- Admin do sistema padrao  (senha: password)
INSERT INTO "Usuarios" (nome, email, senha_hash, papel) VALUES
  ('Administrador do Sistema', 'admin@cidadeativa.com',
   '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uZpfsug3u',
   'super_admin')
ON CONFLICT (email) DO NOTHING;

-- ------------------------------------------------------------
-- Ocorrencias
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Ocorrencias" (
  id            SERIAL PRIMARY KEY,
  titulo        VARCHAR(200) NOT NULL,
  descricao     TEXT,
  endereco      VARCHAR(300),
  latitude      NUMERIC(10,7),
  longitude     NUMERIC(10,7),
  usuario_id    INTEGER      NOT NULL
                  REFERENCES "Usuarios"(id)   ON DELETE CASCADE,
  categoria_id  INTEGER      NOT NULL
                  REFERENCES "Categorias"(id) ON DELETE RESTRICT,
  status_id     INTEGER      NOT NULL DEFAULT 1
                  REFERENCES "Status"(id)     ON DELETE RESTRICT,
  bairro_id     INTEGER
                  REFERENCES "Bairros"(id)    ON DELETE SET NULL,
  votos         INTEGER      NOT NULL DEFAULT 0,
  deletado_em   TIMESTAMPTZ  DEFAULT NULL,
  criado_em     TIMESTAMPTZ  DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ  DEFAULT NOW()
);

-- Trigger: atualiza atualizado_em automaticamente
CREATE OR REPLACE FUNCTION update_atualizado_em()
RETURNS TRIGGER AS $$
BEGIN
  NEW.atualizado_em = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ocorrencias_updated ON "Ocorrencias";
CREATE TRIGGER trg_ocorrencias_updated
  BEFORE UPDATE ON "Ocorrencias"
  FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

-- ------------------------------------------------------------
-- Imagens
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Imagens" (
  id             SERIAL PRIMARY KEY,
  ocorrencia_id  INTEGER      NOT NULL
                   REFERENCES "Ocorrencias"(id) ON DELETE CASCADE,
  url            VARCHAR(500) NOT NULL,
  criado_em      TIMESTAMPTZ  DEFAULT NOW()
);

-- ------------------------------------------------------------
-- HistoricoStatus
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "HistoricoStatus" (
  id             SERIAL PRIMARY KEY,
  ocorrencia_id  INTEGER NOT NULL
                   REFERENCES "Ocorrencias"(id) ON DELETE CASCADE,
  status_id      INTEGER NOT NULL
                   REFERENCES "Status"(id)      ON DELETE RESTRICT,
  usuario_id     INTEGER NOT NULL
                   REFERENCES "Usuarios"(id)    ON DELETE CASCADE,
  observacao     TEXT,
  criado_em      TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------
-- Chamados de exclusao
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "ChamadosExclusao" (
  id            SERIAL PRIMARY KEY,
  ocorrencia_id INTEGER NOT NULL
                 REFERENCES "Ocorrencias"(id) ON DELETE CASCADE,
  usuario_id    INTEGER NOT NULL
                 REFERENCES "Usuarios"(id) ON DELETE CASCADE,
  motivo        TEXT NOT NULL,
  status        VARCHAR(20) NOT NULL DEFAULT 'aberto'
                 CHECK (status IN ('aberto','aprovado','rejeitado')),
  criado_em     TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------
-- Votos (1 voto por usuario por ocorrencia)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Votos" (
  id             SERIAL PRIMARY KEY,
  usuario_id     INTEGER NOT NULL
                   REFERENCES "Usuarios"(id)    ON DELETE CASCADE,
  ocorrencia_id  INTEGER NOT NULL
                   REFERENCES "Ocorrencias"(id) ON DELETE CASCADE,
  criado_em      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (usuario_id, ocorrencia_id)
);

-- ------------------------------------------------------------
-- Favoritos
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Favoritos" (
  id             SERIAL PRIMARY KEY,
  usuario_id     INTEGER NOT NULL
                   REFERENCES "Usuarios"(id)    ON DELETE CASCADE,
  ocorrencia_id  INTEGER NOT NULL
                   REFERENCES "Ocorrencias"(id) ON DELETE CASCADE,
  criado_em      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (usuario_id, ocorrencia_id)
);

-- ------------------------------------------------------------
-- AuditoriaLogin
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "AuditoriaLogin" (
  id         SERIAL PRIMARY KEY,
  usuario_id INTEGER      REFERENCES "Usuarios"(id) ON DELETE SET NULL,
  email      VARCHAR(191),
  ip         VARCHAR(45),
  user_agent TEXT,
  sucesso    BOOLEAN NOT NULL,
  criado_em  TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------
-- Verificacao final
-- ------------------------------------------------------------
DO $$
DECLARE
  total_tabelas INT;
BEGIN
  SELECT COUNT(*) INTO total_tabelas
  FROM information_schema.tables
  WHERE table_schema = 'public'
    AND table_name IN (
      'Status','Categorias','Bairros','Usuarios',
      'Ocorrencias','Imagens','HistoricoStatus','ChamadosExclusao',
      'Votos','Favoritos','AuditoriaLogin'
    );

  IF total_tabelas = 11 THEN
    RAISE NOTICE '==> OK: todas as 11 tabelas criadas com sucesso.';
  ELSE
    RAISE WARNING '==> ATENCAO: apenas % de 11 tabelas encontradas.', total_tabelas;
  END IF;
END;
$$;

-- ============================================================
-- MIGRACAO v2 — verificacao de email e reset de senha
-- ============================================================

ALTER TABLE "Usuarios"
  ADD COLUMN IF NOT EXISTS email_verificado     BOOLEAN      NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS token_verificacao    VARCHAR(200) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS token_verificacao_exp TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS token_reset_senha    VARCHAR(200) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS token_reset_exp      TIMESTAMPTZ DEFAULT NULL;

-- Indice para busca rapida por token
CREATE INDEX IF NOT EXISTS idx_usuarios_token_verificacao ON "Usuarios"(token_verificacao);
CREATE INDEX IF NOT EXISTS idx_usuarios_token_reset       ON "Usuarios"(token_reset_senha);

-- ============================================================
-- MIGRACAO v3 — Adiciona coluna data_ocorrencia em Ocorrencias
-- ============================================================

SET client_encoding = 'UTF8';

-- Adiciona coluna data_ocorrencia com valor default NOW() para não quebrar consultas
ALTER TABLE "Ocorrencias"
  ADD COLUMN IF NOT EXISTS data_ocorrencia TIMESTAMPTZ NOT NULL DEFAULT now();

-- Garante que linhas existentes recebam um valor (caso o DB antigo não preencha automaticamente)
UPDATE "Ocorrencias"
SET data_ocorrencia = now()
WHERE data_ocorrencia IS NULL;

-- Confirma o resultado
DO $$
DECLARE
  col_exists INT;
  total_rows INT;
BEGIN
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.columns
  WHERE table_name = 'Ocorrencias'
    AND column_name = 'data_ocorrencia';

  SELECT COUNT(*) INTO total_rows FROM "Ocorrencias";

  IF col_exists = 1 THEN
    RAISE NOTICE '==> OK: coluna data_ocorrencia presente. Linhas na tabela: %', total_rows;
  ELSE
    RAISE WARNING '==> ERRO: coluna data_ocorrencia NAO encontrada.';
  END IF;
END;
$$;
