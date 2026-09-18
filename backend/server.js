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
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // permite servir imagens
  // O popup do Google/Firebase precisa conservar a referência à janela de origem.
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
}));

// ── CORS ─────────────────────────────────────────────────────
const origens = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',')
  : ['http://localhost:5173'];

app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? origens : '*',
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
app.get('/api/health',      (_req, res) => res.json({ status: 'ok', ts: new Date() }));

// ── Handler de erros do Multer e outros ─────────────────────
app.use((err, _req, res, _next) => {
  if (err.code === 'LIMIT_FILE_SIZE')
    return res.status(400).json({ erro: 'Arquivo muito grande. Máximo 5MB.' });
  if (err.code === 'LIMIT_FILE_COUNT')
    return res.status(400).json({ erro: 'Máximo 5 arquivos por envio.' });
  if (err.message?.includes('imagem'))
    return res.status(400).json({ erro: err.message });

  logger.error('Erro não tratado', { erro: err.message, stack: err.stack });
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

// ── 404 ──────────────────────────────────────────────────────
app.use((_req, res) => res.status(404).json({ erro: 'Endpoint não encontrado.' }));

// ── Inicialização ─────────────────────────────────────────────
const PORT = process.env.PORT || 3001;

(async () => {
  try {
    await sequelize.authenticate();
    logger.info('Banco de dados conectado.');
    await sequelize.sync({ alter: false });
    app.listen(PORT, () => logger.info(`API rodando na porta ${PORT}`));
  } catch (err) {
    logger.error('Falha ao iniciar servidor', { erro: err.message });
    process.exit(1);
  }
})();