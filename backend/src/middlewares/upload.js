const multer  = require('multer');
const path    = require('path');
const sharp   = require('sharp');
const logger  = require('../utils/logger');
const { uploadImagem } = require('../config/supabaseStorage');

// Magic numbers (assinaturas binárias) dos formatos aceitos
const MAGIC = {
  jpeg: [Buffer.from([0xFF, 0xD8, 0xFF])],
  png:  [Buffer.from([0x89, 0x50, 0x4E, 0x47])],
  webp: [Buffer.from([0x52, 0x49, 0x46, 0x46])],  // RIFF....WEBP
};

/**
 * Verifica os magic numbers (primeiros bytes) do arquivo em memória.
 * Retorna true se o arquivo for realmente JPEG, PNG ou WebP.
 */
function verificarMagicNumbers(buf) {
  if (MAGIC.jpeg.some(m => buf.slice(0, m.length).equals(m))) return true;
  if (MAGIC.png.some(m  => buf.slice(0, m.length).equals(m))) return true;
  // WebP: bytes 0-3 = RIFF, bytes 8-11 = WEBP
  if (buf.slice(0, 4).equals(MAGIC.webp[0]) &&
      buf.slice(8, 12).toString() === 'WEBP') return true;

  return false;
}

// Armazenamento em memória — o buffer é comprimido pelo Sharp e enviado
// direto para o Supabase Storage, sem gravar no disco local do Render
// (que é efêmero e é apagado a cada novo deploy ou reinício do serviço).
const storage = multer.memoryStorage();

// Filtro 1 de 2: extensão + MIME type
const fileFilter = (_req, file, cb) => {
  const extOk  = /\.(jpeg|jpg|png|webp)$/i.test(path.extname(file.originalname));
  const mimeOk = /^image\/(jpeg|png|webp)$/.test(file.mimetype);

  if (!extOk || !mimeOk) {
    return cb(new Error('Somente imagens JPEG, PNG ou WebP são aceitas.'));
  }
  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,  // 5 MB por arquivo
    files: 5,                    // máximo 5 arquivos por requisição
  },
});

/**
 * Middleware pós-upload: valida magic numbers, comprime com Sharp e envia
 * o resultado para o Supabase Storage. Deve ser encadeado DEPOIS do multer.
 * Preenche `arquivo.publicUrl` com a URL pública definitiva da imagem,
 * usada depois pelo controller para gravar no banco.
 */
async function processarImagens(req, _res, next) {
  const arquivos = req.files || (req.file ? [req.file] : []);
  if (!arquivos.length) return next();

  try {
    for (const arquivo of arquivos) {
      // Filtro 2 de 2: verifica magic numbers reais do arquivo
      if (!verificarMagicNumbers(arquivo.buffer)) {
        return next(new Error(`Arquivo "${arquivo.originalname}" não é uma imagem válida.`));
      }

      // Comprime e converte para WebP (melhor compressão)
      const bufferComprimido = await sharp(arquivo.buffer)
        .resize(1280, 1280, {
          fit: 'inside',         // mantém proporção, máximo 1280x1280
          withoutEnlargement: true,
        })
        .webp({ quality: 82 })   // qualidade 82 = bom equilíbrio tamanho/qualidade
        .toBuffer();

      const nomeArquivo = `${Date.now()}-${Math.round(Math.random() * 1e9)}.webp`;

      arquivo.publicUrl = await uploadImagem(bufferComprimido, nomeArquivo, 'image/webp');
      arquivo.filename  = nomeArquivo;

      logger.info('Imagem enviada ao Supabase Storage', {
        original: arquivo.originalname,
        arquivo:  nomeArquivo,
      });
    }

    next();
  } catch (err) {
    logger.error('Erro ao processar imagem', { erro: err.message });
    next(err);
  }
}

module.exports = { upload, processarImagens };