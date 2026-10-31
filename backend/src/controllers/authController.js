const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const crypto   = require('crypto');
const { Usuario, Ocorrencia, AuditoriaLogin } = require('../models');
const logger   = require('../utils/logger');
const { firebaseAuth } = require('../config/firebaseAdmin');
const responderErroInterno = require('../utils/responderErroInterno');

// ── Helpers ──────────────────────────────────────────────────────────────────

const gerarToken = (usuario) =>
  jwt.sign({ id: usuario.id, papel: usuario.papel }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    algorithm: 'HS256',
  });

const getIP = (req) => req.ip || req.socket.remoteAddress || '';

async function validarTokenEmail(idToken) {
  const auth = firebaseAuth();
  if (!auth) {
    const erro = new Error('Autenticacao Firebase indisponivel.');
    erro.status = 503;
    throw erro;
  }

  let dados;
  try {
    dados = await auth.verifyIdToken(idToken, true);
  } catch {
    const erro = new Error('Token Firebase invalido ou expirado.');
    erro.status = 401;
    throw erro;
  }

  if (dados.firebase?.sign_in_provider !== 'password' || !dados.email || dados.email_verified !== true) {
    const erro = new Error('Confirme o e-mail da conta Firebase antes de continuar.');
    erro.status = 403;
    erro.codigo = 'EMAIL_NAO_VERIFICADO';
    throw erro;
  }

  return dados;
}

async function obterUsuarioEmail(dados, nomeInformado, ip) {
  const emailNormalizado = dados.email.toLowerCase().trim();
  let usuario = await Usuario.findOne({ where: { email: emailNormalizado } });

  if (!usuario) {
    const nome = (nomeInformado || dados.name || emailNormalizado.split('@')[0]).trim().slice(0, 150);
    if (nome.length < 2) {
      const erro = new Error('Nome deve ter pelo menos 2 caracteres.');
      erro.status = 400;
      throw erro;
    }

    usuario = await Usuario.create({
      nome,
      email: emailNormalizado,
      // A senha real fica somente no Firebase Authentication.
      senha_hash: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12),
      email_verificado: true,
    });
    logger.info('Novo usuário registrado com e-mail Firebase.');
  } else {
    // A verificacao Firebase prova o controle do endereco; o papel e os demais
    // dados locais permanecem intactos para nao alterar privilegios existentes.
    await usuario.update({
      email_verificado: true,
      ultimo_acesso: new Date(),
      ultimo_ip: ip,
    });
  }

  return usuario;
}

function responderComSessao(res, usuario) {
  const token = gerarToken(usuario);
  return res.json({
    token,
    usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel },
  });
}

// ── POST /api/auth/registro ──────────────────────────────────────────────────
exports.registro = async (req, res) => {
  try {
    const { idToken, nome } = req.body;
    if (!idToken) return res.status(400).json({ erro: 'Token Firebase nao fornecido.' });

    const ip = getIP(req);
    const dados = await validarTokenEmail(idToken);
    if (nome !== undefined && (typeof nome !== 'string' || nome.trim().length < 2)) {
      return res.status(400).json({ erro: 'Nome deve ter pelo menos 2 caracteres.' });
    }

    const usuario = await obterUsuarioEmail(dados, nome, ip);
    await AuditoriaLogin.create({
      usuario_id: usuario.id,
      email: usuario.email,
      ip,
      user_agent: req.headers['user-agent'] || '',
      sucesso: true,
    }).catch(() => logger.warn('Falha ao registrar auditoria de autenticação.'));

    logger.info('Cadastro por e-mail confirmado pelo Firebase', { id: usuario.id });
    return responderComSessao(res, usuario);
  } catch (err) {
    if (err.status) return res.status(err.status).json({ erro: err.message, codigo: err.codigo });
    logger.error('Falha no cadastro Firebase.', { tipo: err.name });
    return res.status(500).json({ erro: 'Erro ao processar cadastro.' });
  }
};

// ── POST /api/auth/login ─────────────────────────────────────────────────────
exports.login = async (req, res) => {
  const ip         = getIP(req);
  const user_agent = req.headers['user-agent'] || '';

  try {
    const { idToken } = req.body;
    if (!idToken) return res.status(400).json({ erro: 'Token Firebase nao fornecido.' });

    const dados = await validarTokenEmail(idToken);
    const emailNormalizado = dados.email.toLowerCase().trim();
    const usuario = await Usuario.findOne({ where: { email: emailNormalizado } });

    await AuditoriaLogin.create({
      usuario_id: usuario?.id || null, email: emailNormalizado, ip, user_agent, sucesso: Boolean(usuario),
    }).catch(() => logger.warn('Falha ao registrar auditoria de autenticação.'));

    if (!usuario) {
      return res.status(404).json({
        erro: 'Cadastro CityOn ainda nao concluido.',
        codigo: 'CADASTRO_PENDENTE',
      });
    }

    await usuario.update({ email_verificado: true, ultimo_acesso: new Date(), ultimo_ip: ip });
    logger.info('Login por e-mail Firebase realizado.');
    return responderComSessao(res, usuario);
  } catch (err) {
    if (err.status) return res.status(err.status).json({ erro: err.message, codigo: err.codigo });
    logger.error('Falha no login.', { tipo: err.name });
    res.status(500).json({ erro: 'Erro ao processar login.' });
  }
};

// ── POST /api/auth/google ───────────────────────────────────────────────────
// O navegador envia somente um ID token do Firebase. A identidade é validada
// aqui no servidor antes de qualquer conta local ser criada ou vinculada.
exports.loginGoogle = async (req, res) => {
  const ip = getIP(req);
  const user_agent = req.headers['user-agent'] || '';

  try {
    const { idToken } = req.body;
    if (!idToken) return res.status(400).json({ erro: 'Token do Google não fornecido.' });

    const auth = firebaseAuth();
    if (!auth) {
      logger.error('Login Google indisponível: credenciais Firebase ausentes.');
      return res.status(503).json({ erro: 'Login com Google ainda não está configurado.' });
    }

    const dados = await auth.verifyIdToken(idToken, true);
    if (dados.firebase?.sign_in_provider !== 'google.com' || !dados.email || !dados.email_verified) {
      return res.status(401).json({ erro: 'Não foi possível confirmar a conta Google.' });
    }

    const emailGoogle = dados.email.toLowerCase().trim();
    const nomeGoogle = (dados.name || emailGoogle.split('@')[0]).trim().slice(0, 150) || 'Cidadão CityOn';
    const avatarGoogle = dados.picture?.slice(0, 500) || null;
    let usuario = await Usuario.findOne({ where: { email: emailGoogle } });

    if (!usuario) {
      // A coluna continua obrigatória para compatibilidade com o login local.
      // A senha aleatória nunca é exposta e não permite login sem redefinição.
      const senha_hash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
      usuario = await Usuario.create({
        nome: nomeGoogle,
        email: emailGoogle,
        senha_hash,
        email_verificado: true,
        avatar_url: avatarGoogle,
      });
      logger.info('Novo usuário registrado com Google.');
    } else {
      await usuario.update({
        email_verificado: true,
        avatar_url: usuario.avatar_url || avatarGoogle,
        ultimo_acesso: new Date(),
        ultimo_ip: ip,
      });
    }

    await AuditoriaLogin.create({
      usuario_id: usuario.id, email: emailGoogle, ip, user_agent, sucesso: true,
    }).catch(() => logger.warn('Falha ao registrar auditoria de autenticação.'));

    const token = gerarToken(usuario);
    res.json({
      token,
      usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel },
    });
  } catch (err) {
    logger.warn('Falha no login com Google.', { tipo: err.name });
    res.status(401).json({ erro: 'Não foi possível validar o login com Google.' });
  }
};

// ── GET /api/auth/perfil ─────────────────────────────────────────────────────
exports.perfil = async (req, res) => {
  try {
    const usuario = await Usuario.findByPk(req.usuario.id, {
      attributes: ['id', 'nome', 'email', 'papel', 'avatar_url', 'criado_em',
                   'ultimo_acesso', 'ultimo_ip', 'email_verificado'],
    });

    const total      = await Ocorrencia.count({ where: { usuario_id: req.usuario.id, deletado_em: null } });
    const resolvidos = await Ocorrencia.count({ where: { usuario_id: req.usuario.id, status_id: 4, deletado_em: null } });

    res.json({ usuario, stats: { total, resolvidos } });
  } catch (err) {
    responderErroInterno(res, err);
  }
};

// ── PATCH /api/auth/perfil ───────────────────────────────────────────────────
exports.atualizarPerfil = async (req, res) => {
  try {
    const { nome, senha_atual, nova_senha, idToken } = req.body;
    const usuario = await Usuario.findByPk(req.usuario.id);
    const updates = {};

    if (nome?.trim()) updates.nome = nome.trim();

    if (nova_senha) {
      if (!senha_atual && !idToken)
        return res.status(400).json({ erro: 'Informe a senha atual para altera-la.' });

      if (nova_senha.length < 8)
        return res.status(400).json({ erro: 'Nova senha deve ter pelo menos 8 caracteres.' });

      if (!/(?=.*[a-zA-Z])(?=.*\d)/.test(nova_senha))
        return res.status(400).json({ erro: 'A nova senha deve conter letras e numeros.' });

      if (idToken) {
        const dados = await validarTokenEmail(idToken);
        if (dados.email.toLowerCase().trim() !== usuario.email) {
          return res.status(403).json({ erro: 'O token Firebase nao pertence a esta conta.' });
        }
        // Exige reautenticacao recente antes de alterar a senha no Firebase.
        if (!dados.auth_time || Date.now() / 1000 - dados.auth_time > 5 * 60) {
          return res.status(403).json({ erro: 'Confirme sua senha novamente antes de altera-la.' });
        }
        await firebaseAuth().updateUser(dados.uid, { password: nova_senha });
      } else {
        const ok = await bcrypt.compare(senha_atual, usuario.senha_hash);
        if (!ok) return res.status(401).json({ erro: 'Senha atual incorreta.' });
      }

      updates.senha_hash = await bcrypt.hash(nova_senha, 12);

    }

    if (!Object.keys(updates).length)
      return res.status(400).json({ erro: 'Nenhum dado para atualizar.' });

    await usuario.update(updates);
    logger.info('Perfil atualizado', { id: usuario.id });

    res.json({ mensagem: 'Perfil atualizado com sucesso.' });
  } catch (err) {
    if (err.code === 'auth/invalid-password' || err.code === 'auth/weak-password') {
      return res.status(400).json({ erro: 'A nova senha nao atende aos requisitos do Firebase.' });
    }
    if (err.status) return res.status(err.status).json({ erro: err.message, codigo: err.codigo });
    logger.error('Erro ao atualizar perfil', { erro: err.message });
    responderErroInterno(res, err);
  }
};
