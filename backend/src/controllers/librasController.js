const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const logger = require('../utils/logger');

const MAX_TEXTO = 500;
const MAX_GLOSA = 5000;
const MAX_RESPOSTA_JSON = 1024 * 1024;
const TIMEOUT_API_MS = 15000;

class ErroLibras extends Error {
  constructor(status, message, retryAfter) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

function urlBaseLibras() {
  const configurada = process.env.VLIBRAS_API_BASE_URL?.trim();
  if (!configurada) {
    throw new ErroLibras(503, 'O serviço de Libras não está configurado.');
  }

  let base;
  try {
    base = new URL(configurada);
  } catch {
    throw new ErroLibras(503, 'A URL do serviço de Libras não é válida.');
  }

  if (
    !['http:', 'https:'].includes(base.protocol) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    (process.env.NODE_ENV === 'production' && base.protocol !== 'https:')
  ) {
    throw new ErroLibras(503, 'A URL do serviço de Libras não é válida para este ambiente.');
  }

  return base;
}

async function consultarLibras(caminho, opcoes = {}, parametros) {
  const base = urlBaseLibras();
  const url = new URL(caminho, base.href.endsWith('/') ? base : `${base.href}/`);
  if (parametros) {
    for (const [chave, valor] of Object.entries(parametros)) {
      url.searchParams.set(chave, valor);
    }
  }

  let resposta;
  try {
    resposta = await fetch(url, {
      ...opcoes,
      signal: AbortSignal.timeout(TIMEOUT_API_MS),
    });
  } catch (erro) {
    const expirou = erro.name === 'TimeoutError' || erro.name === 'AbortError';
    throw new ErroLibras(
      expirou ? 504 : 503,
      expirou
        ? 'O serviço de Libras demorou demais para responder.'
        : 'Não foi possível conectar ao serviço de Libras.'
    );
  }

  if (!resposta.ok) {
    const retryAfter = resposta.headers.get('retry-after');
    await resposta.body?.cancel();
    throw new ErroLibras(
      resposta.status === 429 ? 429 : resposta.status >= 500 ? 503 : 502,
      resposta.status === 429
        ? 'O serviço de Libras atingiu o limite de requisições. Tente novamente mais tarde.'
        : 'O serviço de Libras não conseguiu processar esta solicitação.',
      /^\d{1,5}$/.test(retryAfter || '') ? retryAfter : undefined
    );
  }

  return resposta;
}

async function lerJson(resposta) {
  const tamanho = Number(resposta.headers.get('content-length'));
  if (Number.isFinite(tamanho) && tamanho > MAX_RESPOSTA_JSON) {
    await resposta.body?.cancel();
    throw new ErroLibras(502, 'O serviço de Libras retornou uma resposta inválida.');
  }

  const texto = await resposta.text();
  if (Buffer.byteLength(texto, 'utf8') > MAX_RESPOSTA_JSON) {
    throw new ErroLibras(502, 'O serviço de Libras retornou uma resposta inválida.');
  }

  try {
    return JSON.parse(texto);
  } catch {
    return texto;
  }
}

function responderErro(res, erro) {
  const status = erro instanceof ErroLibras ? erro.status : 502;
  if (erro.retryAfter) res.setHeader('Retry-After', erro.retryAfter);
  if (!(erro instanceof ErroLibras)) {
    logger.warn('Resposta inválida do serviço de Libras.', { tipo: erro.name });
  }
  return res.status(status).json({
    erro: erro instanceof ErroLibras
      ? erro.message
      : 'O serviço de Libras retornou uma resposta inválida.',
  });
}

function extrairGlosa(resposta) {
  if (typeof resposta === 'string') return resposta.trim();
  if (!resposta || typeof resposta !== 'object' || Array.isArray(resposta)) return '';
  const glosa = resposta.glosa ?? resposta.gloss;
  return typeof glosa === 'string' ? glosa.trim() : '';
}

function idVideoValido(id) {
  if (
    (typeof id !== 'string' && (typeof id !== 'number' || !Number.isFinite(id))) ||
    !/^[a-zA-Z0-9._~-]{1,200}$/.test(String(id).trim())
  ) {
    return false;
  }
  const valor = String(id).trim();
  return valor !== '.' && valor !== '..';
}

exports.traduzir = async (req, res) => {
  const texto = typeof req.query.text === 'string' ? req.query.text.trim() : '';
  if (!texto || texto.length > MAX_TEXTO) {
    return res.status(400).json({ erro: `Informe um texto de 1 a ${MAX_TEXTO} caracteres.` });
  }

  try {
    const resposta = await consultarLibras('translate', {}, { text: texto });
    const glosa = extrairGlosa(await lerJson(resposta));
    if (!glosa || glosa.length > MAX_GLOSA) {
      throw new ErroLibras(502, 'O serviço de Libras retornou uma tradução inválida.');
    }
    return res.json({ glosa });
  } catch (erro) {
    return responderErro(res, erro);
  }
};

exports.gerarVideo = async (req, res) => {
  const glosa = typeof req.body?.gloss === 'string' ? req.body.gloss.trim() : '';
  if (!glosa || glosa.length > MAX_GLOSA) {
    return res.status(400).json({ erro: `Informe uma glosa de 1 a ${MAX_GLOSA} caracteres.` });
  }

  try {
    const resposta = await consultarLibras('video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ gloss: glosa }),
    });
    const dados = await lerJson(resposta);
    const id = typeof dados === 'string' ? dados : dados && typeof dados === 'object' ? dados.id : null;
    if (!idVideoValido(id)) {
      throw new ErroLibras(502, 'O serviço de Libras não retornou um identificador de vídeo válido.');
    }
    return res.json({ id: String(id).trim() });
  } catch (erro) {
    return responderErro(res, erro);
  }
};

exports.estadoVideo = async (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id : '';
  if (!idVideoValido(id)) {
    return res.status(400).json({ erro: 'Identificador de vídeo inválido.' });
  }

  try {
    const resposta = await consultarLibras(`video/status/${encodeURIComponent(id)}`);
    const dados = await lerJson(resposta);
    if (
      !dados ||
      typeof dados !== 'object' ||
      Array.isArray(dados) ||
      (typeof dados.status !== 'string' && typeof dados.status !== 'number')
    ) {
      throw new ErroLibras(502, 'O serviço de Libras retornou um estado de vídeo inválido.');
    }

    const fileName = dados.fileName ?? dados.filename;
    const fileSize = dados.fileSize;
    if (
      (fileName !== undefined && typeof fileName !== 'string') ||
      (fileSize !== undefined && !Number.isFinite(fileSize))
    ) {
      throw new ErroLibras(502, 'O serviço de Libras retornou um estado de vídeo inválido.');
    }
    return res.json({
      status: dados.status,
      ...(typeof fileName === 'string' ? { fileName } : {}),
      ...(Number.isFinite(fileSize) ? { fileSize } : {}),
    });
  } catch (erro) {
    return responderErro(res, erro);
  }
};

exports.baixarVideo = async (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id : '';
  if (!idVideoValido(id)) {
    return res.status(400).json({ erro: 'Identificador de vídeo inválido.' });
  }

  let resposta;
  try {
    resposta = await consultarLibras(`video/${encodeURIComponent(id)}`, {
      headers: { Accept: 'video/*, application/octet-stream' },
    });
    const tipo = resposta.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (!tipo || (!tipo.startsWith('video/') && tipo !== 'application/octet-stream') || !resposta.body) {
      await resposta.body?.cancel();
      throw new ErroLibras(502, 'O serviço de Libras não retornou um arquivo de vídeo válido.');
    }

    res.status(200);
    res.setHeader('Content-Type', tipo);
    res.setHeader('Cache-Control', 'private, no-store');
    const tamanho = resposta.headers.get('content-length');
    if (/^\d+$/.test(tamanho || '')) res.setHeader('Content-Length', tamanho);
    await pipeline(Readable.fromWeb(resposta.body), res);
  } catch (erro) {
    if (res.headersSent) {
      res.destroy(erro);
      return;
    }
    return responderErro(res, erro);
  }
};
