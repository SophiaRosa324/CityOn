const rateLimit = require('express-rate-limit');

// Mensagem padrão de erro
const handler = (req, res) =>
  res.status(429).json({ erro: 'Muitas requisições. Aguarde e tente novamente.' });

// ── Limite geral da API ──────────────────────────────────────
// 200 requisições por 15 minutos por IP
exports.geral = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  handler,
});

// ── Login: proteção contra brute-force ──────────────────────
// 10 tentativas por 15 minutos por IP
exports.login = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({ erro: 'Muitas tentativas de login. Aguarde 15 minutos.' }),
});

// ── Criação de ocorrências: anti-spam ───────────────────────
// Máximo 10 ocorrências por hora por IP
exports.criarOcorrencia = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({ erro: 'Limite de cadastros atingido. Tente novamente em 1 hora.' }),
});

// ── Registro: evita criação em massa de contas ──────────────
// 5 cadastros por hora por IP
exports.registro = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({ erro: 'Muitos cadastros. Tente novamente em 1 hora.' }),
});

// ── Upload de imagens ────────────────────────────────────────
// 20 uploads por 10 minutos por IP
exports.upload = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler,
});

// ── E-mails (verificacao, reset): evita abuso ────────────────
// 3 solicitacoes por hora por IP
exports.email = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({ erro: 'Muitas solicitacoes de e-mail. Aguarde 1 hora.' }),
});
