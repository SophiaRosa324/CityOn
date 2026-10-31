-- CityOn: configuração mínima do bucket de imagens no Supabase Storage.
-- Execute no SQL Editor do projeto Supabase.
-- Imagens são públicas para exibição no site; uploads são feitos apenas
-- pelo backend, usando a chave secreta armazenada no servidor.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ocorrencias',
  'ocorrencias',
  true,
  5242880,
  ARRAY['image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Não crie políticas de INSERT, UPDATE ou DELETE para anon/authenticated.
-- O backend usa a chave secreta, que pode gravar sem políticas de cliente.
-- Bucket público permite leitura de arquivos por URL, mas não listagem nem upload.
