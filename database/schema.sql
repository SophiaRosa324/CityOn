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
  cidade    VARCHAR(100) NOT NULL DEFAULT 'Sorocaba',
  estado    CHAR(2)      NOT NULL DEFAULT 'SP',
  criado_em TIMESTAMPTZ  DEFAULT NOW()
);

INSERT INTO "Bairros" (nome) VALUES
  ('Centro'),
  ('Campolim'),
  ('Eden'),
  ('Vila Haro'),
  ('Wanel Ville'),
  ('Jardim Simus'),
  ('Jardim Sao Guilherme'),
  ('Vila Santana'),
  ('Parque das Laranjeiras'),
  ('Brigadeiro Tobias')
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

-- Admin do sistema padrao  (senha: CityOnAdmin2026! — TROQUE apos o primeiro login)
INSERT INTO "Usuarios" (nome, email, senha_hash, papel, email_verificado) VALUES
  ('Administrador do Sistema', 'admin@cidadeativa.com',
   '$2a$12$2NoMXut.F3IWWxt0/U51we3DX6IXcW3i19yGq64MBOYLQ.KgzONP.',
   'super_admin', true)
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
-- DADOS DE DEMONSTRACAO — 20 ocorrencias em Sorocaba
-- Podem ser executados mais de uma vez sem duplicar registros.
-- ============================================================

-- Bairros usados pelos registros de demonstracao.
INSERT INTO "Bairros" (nome, cidade, estado)
SELECT dados.nome, 'Sorocaba', 'SP'
FROM (VALUES
  ('Centro'),
  ('Campolim'),
  ('Eden'),
  ('Vila Haro'),
  ('Wanel Ville'),
  ('Jardim Simus'),
  ('Jardim Sao Guilherme'),
  ('Vila Santana'),
  ('Parque das Laranjeiras'),
  ('Brigadeiro Tobias')
) AS dados(nome)
WHERE NOT EXISTS (
  SELECT 1 FROM "Bairros" b
  WHERE b.nome = dados.nome AND b.cidade = 'Sorocaba'
);

INSERT INTO "Ocorrencias" (
  titulo, descricao, endereco, latitude, longitude,
  usuario_id, categoria_id, status_id, bairro_id
)
SELECT
  dados.titulo, dados.descricao, dados.endereco, dados.latitude, dados.longitude,
  usuario.id, categoria.id, dados.status_id, bairro.id
FROM (VALUES
  ('Buraco na Rua da Penha', 'Buraco grande proximo ao cruzamento, oferecendo risco para motociclistas.', 'Rua da Penha, Centro, Sorocaba', -23.5012000, -47.4556000, 'Buraco na Via', 'Centro', 1, 1),
  ('Lixo acumulado na praca', 'Sacos de lixo e entulho permanecem no local ha varios dias.', 'Praca Coronel Fernando Prestes, Centro, Sorocaba', -23.5019000, -47.4571000, 'Lixo Acumulado', 'Centro', 2, 2),
  ('Poste apagado na Avenida Antonio Carlos Comitre', 'Iluminacao publica apagada durante a noite.', 'Avenida Antonio Carlos Comitre, Campolim, Sorocaba', -23.5191000, -47.4643000, 'Iluminacao Publica', 'Campolim', 1, 3),
  ('Alagamento apos chuva', 'Agua acumulada ocupa parte da via quando chove forte.', 'Avenida Dom Aguirre, Centro, Sorocaba', -23.4948000, -47.4541000, 'Enchente/Alagamento', 'Centro', 2, 1),
  ('Pichacao em ponto de onibus', 'Abrigo de passageiros pichado e precisando de limpeza.', 'Avenida Itavuvu, Jardim Sao Guilherme, Sorocaba', -23.4512000, -47.4789000, 'Vandalismo', 'Jardim Sao Guilherme', 3, 5),
  ('Calçada quebrada perto da escola', 'Trecho irregular dificulta a passagem de cadeirantes.', 'Rua Atanazio Soares, Vila Haro, Sorocaba', -23.4872000, -47.4358000, 'Buraco na Via', 'Vila Haro', 1, 6),
  ('Descarte irregular de entulho', 'Restos de construcao foram descartados na calcada.', 'Rua Jose Totora, Eden, Sorocaba', -23.5477000, -47.4286000, 'Lixo Acumulado', 'Eden', 2, 4),
  ('Sem iluminacao na travessia', 'Faixa de pedestres esta escura no periodo noturno.', 'Avenida General Osorio, Vila Santana, Sorocaba', -23.4831000, -47.4437000, 'Iluminacao Publica', 'Vila Santana', 4, 7),
  ('Bueiro entupido na esquina', 'Escoamento lento e risco de alagamento na proxima chuva.', 'Rua Afonso Vergueiro, Centro, Sorocaba', -23.5058000, -47.4603000, 'Enchente/Alagamento', 'Centro', 1, 2),
  ('Lixeira danificada na pracinha', 'Lixeira esta quebrada e residuos ficam espalhados.', 'Rua Benedito de Almeida, Wanel Ville, Sorocaba', -23.5366000, -47.4838000, 'Vandalismo', 'Wanel Ville', 3, 8),
  ('Asfalto cedendo proximo ao ponto', 'Pavimento apresenta rachaduras e desnivel.', 'Rua Manoel Lopes, Jardim Simus, Sorocaba', -23.5234000, -47.4755000, 'Buraco na Via', 'Jardim Simus', 2, 9),
  ('Lixo em terreno vazio', 'Materiais reciclaveis e moveis velhos foram abandonados.', 'Rua Romeu do Nascimento, Campolim, Sorocaba', -23.5247000, -47.4701000, 'Lixo Acumulado', 'Campolim', 1, 10),
  ('Lampada piscando na rua', 'Lampada do poste pisca continuamente e reduz a visibilidade.', 'Rua Comendador Oetterer, Centro, Sorocaba', -23.4987000, -47.4534000, 'Iluminacao Publica', 'Centro', 4, 11),
  ('Acumulo de agua na rotatoria', 'A pista fica parcialmente alagada apos chuvas moderadas.', 'Avenida Ipanema, Parque das Laranjeiras, Sorocaba', -23.4693000, -47.4724000, 'Enchente/Alagamento', 'Parque das Laranjeiras', 1, 12),
  ('Banco de praca vandalizado', 'Banco de concreto foi danificado e precisa de reparo.', 'Praca do Jardim Sao Guilherme, Sorocaba', -23.4530000, -47.4774000, 'Vandalismo', 'Jardim Sao Guilherme', 3, 13),
  ('Buraco proximo a lombada', 'Buraco aumenta a cada semana e pode danificar veiculos.', 'Estrada do Mato Dentro, Brigadeiro Tobias, Sorocaba', -23.5645000, -47.3799000, 'Buraco na Via', 'Brigadeiro Tobias', 2, 14),
  ('Residuos de poda acumulados', 'Galhos e folhas ocupam parte da calcada.', 'Rua Aparecida, Vila Haro, Sorocaba', -23.4916000, -47.4389000, 'Lixo Acumulado', 'Vila Haro', 4, 15),
  ('Iluminacao apagada no parque', 'Dois postes permanecem apagados perto da area de lazer.', 'Parque das Aguas, Jardim Abaete, Sorocaba', -23.4680000, -47.4637000, 'Iluminacao Publica', 'Parque das Laranjeiras', 1, 16),
  ('Galeria pluvial sem tampa', 'Abertura proxima a via representa risco para pedestres.', 'Rua Padre Madureira, Centro, Sorocaba', -23.5036000, -47.4585000, 'Enchente/Alagamento', 'Centro', 2, 17),
  ('Placa de sinalizacao destruida', 'Placa de transito esta torta e parcialmente ilegivel.', 'Avenida Sao Paulo, Alem Ponte, Sorocaba', -23.4941000, -47.4452000, 'Vandalismo', 'Vila Santana', 4, 18)
) AS dados(titulo, descricao, endereco, latitude, longitude, categoria_nome, bairro_nome, status_id, dias_atras)
JOIN "Usuarios" usuario ON usuario.email = 'admin@cidadeativa.com'
JOIN "Categorias" categoria ON categoria.nome = dados.categoria_nome
LEFT JOIN "Bairros" bairro ON bairro.nome = dados.bairro_nome AND bairro.cidade = 'Sorocaba'
WHERE NOT EXISTS (
  SELECT 1 FROM "Ocorrencias" ocorrencia WHERE ocorrencia.titulo = dados.titulo
);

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
