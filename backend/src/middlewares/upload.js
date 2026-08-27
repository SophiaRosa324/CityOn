const multer  = require('multer');
const path    = require('path');
const fs      = require('fs');
const sharp   = require('sharp');
const logger  = require('../utils/logger');

const dir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

// Magic numbers (assinaturas binárias) dos formatos aceitos
const MAGIC = {
  jpeg: [Buffer.from([0xFF, 0xD8, 0xFF])],
  png:  [Buffer.from([0x89, 0x50, 0x4E, 0x47])],
  webp: [Buffer.from([0x52, 0x49, 0x46, 0x46])],  // RIFF....WEBP
};

/**
 * Verifica os magic numbers (primeiros bytes) do arquivo.
 * Retorna true se o arquivo for realmente JPEG, PNG ou WebP.
 */
function verificarMagicNumbers(filePath) {
  const buf = Buffer.alloc(12);
  const fd  = fs.openSync(filePath, 'r');
  fs.readSync(fd, buf, 0, 12, 0);
  fs.closeSync(fd);

  if (MAGIC.jpeg.some(m => buf.slice(0, m.length).equals(m))) return true;
  if (MAGIC.png.some(m  => buf.slice(0, m.length).equals(m))) return true;
  // WebP: bytes 0-3 = RIFF, bytes 8-11 = WEBP
  if (buf.slice(0, 4).equals(MAGIC.webp[0]) &&
      buf.slice(8, 12).toString() === 'WEBP') return true;

  return false;
}

// Armazenamento temporário — compressão acontece depois
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, dir),
  filename: (_req, file, cb) => {
    const ext  = path.extname(file.originalname).toLowerCase();
    const name = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, name);
  },
});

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
 * Middleware pós-upload: valida magic numbers e comprime com Sharp.
 * Deve ser encadeado DEPOIS do multer.
 * Substitui o arquivo original pela versão comprimida.
 */
async function processarImagens(req, _res, next) {
  const arquivos = req.files || (req.file ? [req.file] : []);
  if (!arquivos.length) return next();

  try {
    for (const arquivo of arquivos) {
      const filePath = arquivo.path;

      // Filtro 2 de 2: verifica magic numbers reais do arquivo
      if (!verificarMagicNumbers(filePath)) {
        fs.unlinkSync(filePath); // remove o arquivo malicioso
        return next(new Error(`Arquivo "${arquivo.originalname}" não é uma imagem válida.`));
      }

      // Comprime e converte para WebP (melhor compressão)
      const outputPath = filePath.replace(/\.(jpeg|jpg|png|webp)$/i, '.webp');
      await sharp(filePath)
        .resize(1280, 1280, {
          fit: 'inside',         // mantém proporção, máximo 1280x1280
          withoutEnlargement: true,
        })
        .webp({ quality: 82 })  // qualidade 82 = bom equilíbrio tamanho/qualidade
        .toFile(outputPath);

      // Remove original e atualiza referências no req
      fs.unlinkSync(filePath);
      arquivo.path     = outputPath;
      arquivo.filename = path.basename(outputPath);
      arquivo.mimetype = 'image/webp';

      logger.info('Imagem processada', {
        original: arquivo.originalname,
        saida: arquivo.filename,
      });
    }

    next();
  } catch (err) {
    logger.error('Erro ao processar imagem', { erro: err.message });
    next(err);
  }
}

module.exports = { upload, processarImagens };
