-- ============================================================
-- MIGRAÇÃO v2 — Adiciona colunas de verificacao e reset
-- Execute este arquivo se o banco foi criado antes da v4
-- Comando: psql -U postgres -d cidadeativa -f database/migration_v2.sql
-- ============================================================

SET client_encoding = 'UTF8';

-- Colunas de verificacao de e-mail e reset de senha
ALTER TABLE "Usuarios"
  ADD COLUMN IF NOT EXISTS email_verificado      BOOLEAN      NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS token_verificacao     VARCHAR(200) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS token_verificacao_exp TIMESTAMPTZ  DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS token_reset_senha     VARCHAR(200) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS token_reset_exp       TIMESTAMPTZ  DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS ultimo_acesso         TIMESTAMPTZ  DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS ultimo_ip             VARCHAR(45)  DEFAULT NULL;

-- Indices para busca rapida por token
CREATE INDEX IF NOT EXISTS idx_usuarios_token_verificacao
  ON "Usuarios"(token_verificacao);

CREATE INDEX IF NOT EXISTS idx_usuarios_token_reset
  ON "Usuarios"(token_reset_senha);

-- Marca o admin padrao como verificado para nao bloquear o login
UPDATE "Usuarios"
SET email_verificado = TRUE
WHERE email = 'admin@cidadeativa.com';

-- Confirma o resultado
DO $$
DECLARE
  total_cols INT;
BEGIN
  SELECT COUNT(*) INTO total_cols
  FROM information_schema.columns
  WHERE table_name = 'Usuarios'
    AND column_name IN (
      'email_verificado','token_verificacao',
      'token_verificacao_exp','token_reset_senha','token_reset_exp'
    );

  IF total_cols = 5 THEN
    RAISE NOTICE '==> OK: todas as 5 colunas de autenticacao presentes.';
  ELSE
    RAISE WARNING '==> ATENCAO: apenas % de 5 colunas encontradas.', total_cols;
  END IF;
END;
$$;
