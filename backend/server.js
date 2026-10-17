require('dotenv').config();
const express  = require('express');
const cors     = require('cors');
const helmet   = require('helmet');
const path     = require('path');
const logger   = require('./src/utils/logger');
const sanitize = require('./src/middlewares/sanitize');
const { geral: limitGeral } = require('./src/middlewares/rateLimits');

const sequelize = require('./src/config/database');
require('./src/models');

const app = express();

// ── Proxy reverso (Render/Vercel) ────────────────────────────
// Necessário para req.ip funcionar corretamente e para o
// express-rate-limit não lançar ERR_ERL_UNEXPECTED_X_FORWARDED_FOR
// quando o header X-Forwarded-For chega do proxy do Render.
app.set('trust proxy', 1);

// ── Segurança HTTP ───────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'none'"],
      baseUri: ["'none'"],
      frameAncestors: ["'none'"],
      formAction: ["'none'"],
      objectSrc: ["'none'"],
    },
  },
  hsts: false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  frameguard: { action: 'deny' },
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // permite servir imagens
  // O popup do Google/Firebase precisa conservar a referência à janela de origem.
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
}));

app.use((req, res, next) => {
  if (process.env.NODE_ENV === 'production' && req.secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  }
  next();
});

// ── CORS ─────────────────────────────────────────────────────
const origensFixas = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
  : ['http://localhost:5173'];

// Cada deploy de preview da Vercel gera uma URL com um hash aleatório
// (ex: city-l5rvrziok-sophiarosa324s-projects.vercel.app), então uma
// lista fixa nunca cobre os próximos previews. Esse regex aceita
// qualquer preview do MESMO projeto Vercel, mantendo os outros domínios
// bloqueados. Ajuste o "city" e o "sophiarosa324s-projects" abaixo se o
// nome do projeto ou o slug do time mudarem na Vercel.
const previewVercelRegex = /^https:\/\/city-[a-z0-9]+-sophiarosa324s-projects\.vercel\.app$/;

function origemPermitida(origin) {
  if (!origin) return true; // requisições sem Origin (ex: curl, health checks)
  if (origensFixas.includes(origin)) return true;
  if (previewVercelRegex.test(origin)) return true;
  return false;
}

app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? (origin, callback) => {
        if (origemPermitida(origin)) return callback(null, true);
          logger.warn('Requisição bloqueada por CORS.');
        return callback(new Error('Não permitido pelo CORS'));
      }
    : '*',
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ── Parsers ──────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));          // limita body JSON
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ── Sanitização e rate limit global ─────────────────────────
app.use(sanitize);
app.use('/api', limitGeral);

// ── Arquivos estáticos ───────────────────────────────────────
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── Rotas ────────────────────────────────────────────────────
app.use('/api/auth',        require('./src/routes/auth'));
app.use('/api/ocorrencias', require('./src/routes/ocorrencias'));
app.use('/api/admin',       require('./src/routes/admin'));
app.use('/api/libras',      require('./src/routes/libras'));
app.get('/api/health',      (_req, res) => res.json({ status: 'ok', ts: new Date() }));

// ── Handler de erros do Multer e outros ─────────────────────
app.use((err, _req, res, _next) => {
  if (err.code === 'LIMIT_FILE_SIZE')
    return res.status(400).json({ erro: 'Arquivo muito grande. Máximo 5MB.' });
  if (err.code === 'LIMIT_FILE_COUNT')
    return res.status(400).json({ erro: 'Máximo 5 arquivos por envio.' });
  if (err.message === 'Somente imagens JPEG, PNG ou WebP são aceitas.')
    return res.status(400).json({ erro: 'Somente imagens JPEG, PNG ou WebP são aceitas.' });
  if (err.message?.includes('imagem'))
    return res.status(400).json({ erro: 'Arquivo inválido. Envie uma imagem JPEG, PNG ou WebP.' });

  if (err.message === 'Não permitido pelo CORS')
    return res.status(403).json({ erro: 'Origem não autorizada.' });

  logger.error('Falha ao processar requisição.');
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

// ── 404 ──────────────────────────────────────────────────────
app.use((_req, res) => res.status(404).json({ erro: 'Endpoint não encontrado.' }));

// ── Inicialização ─────────────────────────────────────────────
const PORT = process.env.PORT || 3001;

(async () => {
  try {
    if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32) {
      throw new Error('JWT_SECRET deve conter pelo menos 32 bytes.');
    }

    await sequelize.authenticate();
    logger.info('Banco de dados conectado.');
    await sequelize.sync({ alter: false });
    app.listen(PORT, () => logger.info(`API rodando na porta ${PORT}`));
  } catch (err) {
    logger.error('Falha ao iniciar servidor.', {
      tipo: err.name,
      codigo: err.original?.code || err.parent?.code || err.code,
    });
    process.exit(1);
  }
})();