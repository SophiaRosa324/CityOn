-- ============================================================
-- MIGRAÇÃO v3 — Adiciona coluna data_ocorrencia em Ocorrencias
-- Execute este arquivo se a aplicação passou a usar a coluna data_ocorrencia
-- Comando: psql -U <usuario> -d <banco> -h <host> -f database/migration_v3.sql
-- Exemplo local: psql -U postgres -d cidadeativa -h localhost -f database/migration_v3.sql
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
