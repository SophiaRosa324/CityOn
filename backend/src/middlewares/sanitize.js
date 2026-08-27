/**
 * Middleware de sanitização contra XSS e injeção.
 * Remove/escapa HTML perigoso de req.body, req.query e req.params.
 * O Sequelize já usa queries parametrizadas (proteção contra SQL Injection),
 * mas sanitizamos as entradas como camada extra de defesa.
 */

const TAGS_PERIGOSAS = /<(script|iframe|object|embed|form|input|link|meta|style)[^>]*>[\s\S]*?<\/\1>/gi;
const ATRIBUTOS_PERIGOSOS = /\s(on\w+|javascript:|data:)\s*=/gi;

function sanitizarString(val) {
  if (typeof val !== 'string') return val;
  return val
    .replace(TAGS_PERIGOSAS, '')          // remove tags perigosas com conteúdo
    .replace(ATRIBUTOS_PERIGOSOS, '')      // remove event handlers inline (onclick=, etc.)
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '') // script tags sem fechar
    .trim();
}

function sanitizarObjeto(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const resultado = {};
  for (const [chave, valor] of Object.entries(obj)) {
    if (typeof valor === 'string') {
      resultado[chave] = sanitizarString(valor);
    } else if (typeof valor === 'object' && valor !== null) {
      resultado[chave] = sanitizarObjeto(valor);
    } else {
      resultado[chave] = valor;
    }
  }
  return resultado;
}

module.exports = (req, _res, next) => {
  if (req.body)   req.body   = sanitizarObjeto(req.body);
  if (req.query)  req.query  = sanitizarObjeto(req.query);
  if (req.params) req.params = sanitizarObjeto(req.params);
  next();
};
