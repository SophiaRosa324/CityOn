const { createClient } = require('@supabase/supabase-js');
const logger = require('../utils/logger');

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'ocorrencias';

let client = null;

/**
 * Cliente do Supabase Storage. Usa a Service Role Key (não a anon key)
 * porque o upload é feito pelo servidor, já autenticado pelo próprio
 * middleware `auth` do Express — não precisamos das políticas de RLS do
 * Supabase Auth para isso, só de permissão de escrita no bucket.
 */
function supabaseStorage() {
  if (client) return client;

  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    logger.error('Supabase Storage não configurado: defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.');
    return null;
  }

  client = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  return client;
}

/**
 * Envia um buffer de imagem para o bucket do Supabase Storage e retorna
 * a URL pública final (absoluta), pronta para ser salva no banco e usada
 * direto no <img src> do frontend.
 */
async function uploadImagem(buffer, filename, mimetype) {
  const supabase = supabaseStorage();
  if (!supabase) throw new Error('Supabase Storage não configurado.');

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(filename, buffer, { contentType: mimetype, upsert: false });

  if (error) throw error;

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(filename);
  return data.publicUrl;
}

module.exports = { uploadImagem, BUCKET };
