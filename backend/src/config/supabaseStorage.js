const { createClient } = require('@supabase/supabase-js');
const logger = require('../utils/logger');

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'ocorrencias';

let client = null;

/**
 * Cliente exclusivo do servidor. A Service Role Key ignora as políticas RLS;
 * nunca pode ser enviada ao frontend ou incluída em logs/respostas.
 * A autorização de upload é feita antes, pelas rotas e middlewares do Express.
 */
function supabaseStorage() {
  if (client) return client;

  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    logger.error('Supabase Storage não configurado: defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.');
    return null;
  }

  client = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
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
