const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const crypto   = require('crypto');
const { Usuario, Ocorrencia, AuditoriaLogin } = require('../models');
const logger   = require('../utils/logger');
const email    = require('../utils/email');
const { firebaseAuth } = require('../config/firebaseAdmin');

// ── Helpers ──────────────────────────────────────────────────────────────────

const gerarToken = (usuario) =>
  jwt.sign({ id: usuario.id, papel: usuario.papel }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const getIP = (req) =>
  req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress || '';

// Gera token seguro de 64 bytes em hex
const gerarTokenSeguro = () => crypto.randomBytes(64).toString('hex');

// ── POST /api/auth/registro ──────────────────────────────────────────────────
exports.registro = async (req, res) => {
  try {
    const { nome, email: emailInput, senha } = req.body;

    if (!nome?.trim() || !emailInput || !senha)
      return res.status(400).json({ erro: 'Nome, e-mail e senha sao obrigatorios.' });

    if (nome.trim().length < 2)
      return res.status(400).json({ erro: 'Nome deve ter pelo menos 2 caracteres.' });

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput))
      return res.status(400).json({ erro: 'E-mail invalido.' });

    if (senha.length < 8)
      return res.status(400).json({ erro: 'Senha deve ter pelo menos 8 caracteres.' });

    // Forca de senha: letras + numeros
    if (!/(?=.*[a-zA-Z])(?=.*\d)/.test(senha))
      return res.status(400).json({ erro: 'A senha deve conter letras e numeros.' });

    const emailNormalizado = emailInput.toLowerCase().trim();
    const existe = await Usuario.findOne({ where: { email: emailNormalizado } });
    if (existe) return res.status(409).json({ erro: 'E-mail ja cadastrado.' });

    const senha_hash          = await bcrypt.hash(senha, 12); // salt 12 para maior seguranca
    const token_verificacao    = gerarTokenSeguro();
    const token_verificacao_exp = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

    const usuario = await Usuario.create({
      nome: nome.trim(),
      email: emailNormalizado,
      senha_hash,
      email_verificado: false,
      token_verificacao,
      token_verificacao_exp,
    });

    // Envia e-mail de verificacao
    await email.enviarVerificacaoEmail(usuario.email, usuario.nome, token_verificacao);

    logger.info('Novo usuario registrado (aguardando verificacao)', {
      id: usuario.id, email: usuario.email,
    });

    // NAO faz login automatico — exige verificacao primeiro
    res.status(201).json({
      mensagem: 'Cadastro realizado! Verifique seu e-mail para ativar sua conta.',
      email: usuario.email,
    });
  } catch (err) {
    logger.error('Erro no registro', { erro: err.message });
    res.status(500).json({ erro: 'Erro ao processar cadastro.' });
  }
};

// ── POST /api/auth/verificar-email ──────────────────────────────────────────
exports.verificarEmail = async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ erro: 'Token nao fornecido.' });

    const usuario = await Usuario.findOne({ where: { token_verificacao: token } });

    if (!usuario)
      return res.status(400).json({ erro: 'Token invalido ou ja utilizado.' });

    if (new Date() > usuario.token_verificacao_exp)
      return res.status(400).json({ erro: 'Token expirado. Solicite um novo e-mail de verificacao.' });

    await usuario.update({
      email_verificado:      true,
      token_verificacao:     null,
      token_verificacao_exp: null,
    });

    const jwtToken = gerarToken(usuario);
    logger.info('E-mail verificado', { id: usuario.id });

    res.json({
      mensagem: 'E-mail verificado com sucesso! Sua conta esta ativa.',
      token: jwtToken,
      usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel },
    });
  } catch (err) {
    logger.error('Erro ao verificar e-mail', { erro: err.message });
    res.status(500).json({ erro: 'Erro ao verificar e-mail.' });
  }
};

// ── POST /api/auth/reenviar-verificacao ─────────────────────────────────────
exports.reenviarVerificacao = async (req, res) => {
  try {
    const { email: emailInput } = req.body;
    if (!emailInput) return res.status(400).json({ erro: 'E-mail obrigatorio.' });

    const usuario = await Usuario.findOne({ where: { email: emailInput.toLowerCase().trim() } });

    // Resposta generica para nao revelar se o e-mail existe
    if (!usuario || usuario.email_verificado) {
      return res.json({ mensagem: 'Se o e-mail existir e nao estiver verificado, voce recebera um novo link.' });
    }

    const token_verificacao    = gerarTokenSeguro();
    const token_verificacao_exp = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await usuario.update({ token_verificacao, token_verificacao_exp });
    await email.enviarVerificacaoEmail(usuario.email, usuario.nome, token_verificacao);

    res.json({ mensagem: 'Novo e-mail de verificacao enviado.' });
  } catch (err) {
    logger.error('Erro ao reenviar verificacao', { erro: err.message });
    res.status(500).json({ erro: 'Erro ao reenviar verificacao.' });
  }
};

// ── POST /api/auth/login ─────────────────────────────────────────────────────
exports.login = async (req, res) => {
  const ip         = getIP(req);
  const user_agent = req.headers['user-agent'] || '';

  try {
    const { email: emailInput, senha } = req.body;

    if (!emailInput || !senha)
      return res.status(400).json({ erro: 'E-mail e senha sao obrigatorios.' });

    const usuario = await Usuario.findOne({ where: { email: emailInput.toLowerCase().trim() } });

    // Mantém a mesma resposta para e-mail inexistente e credenciais inválidas.
    // Também evita acessar senha_hash quando nenhum usuário foi encontrado.
    if (!usuario || !usuario.senha_hash) {
      if (usuario) logger.error('Login: senha_hash ausente para usuario', { id: usuario.id });
      return res.status(401).json({ erro: 'Credenciais invalidas.' });
    }

    const senhaCorreta = await bcrypt.compare(senha, usuario.senha_hash);

    await AuditoriaLogin.create({
      usuario_id: usuario.id, email: emailInput, ip, user_agent, sucesso: senhaCorreta,
    }).catch(() => {});

    if (!senhaCorreta)
      return res.status(401).json({ erro: 'Credenciais invalidas.' });

    // Bloqueia login se e-mail nao verificado
    if (!usuario.email_verificado) {
      return res.status(403).json({
        erro: 'E-mail nao verificado.',
        codigo: 'EMAIL_NAO_VERIFICADO',
        mensagem: 'Verifique seu e-mail antes de entrar. Nao recebeu? Solicite o reenvio.',
      });
    }

    await usuario.update({ ultimo_acesso: new Date(), ultimo_ip: ip });

    const token = gerarToken(usuario);
    logger.info('Login realizado', { id: usuario.id, ip });

    res.json({
      token,
      usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel },
    });
  } catch (err) {
    logger.error('Erro no login', { erro: err.message });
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

    const dados = await auth.verifyIdToken(idToken);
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
      logger.info('Novo usuário registrado com Google', { id: usuario.id, email: usuario.email });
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
    }).catch(() => {});

    const token = gerarToken(usuario);
    res.json({
      token,
      usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel },
    });
  } catch (err) {
    logger.warn('Falha no login com Google', { erro: err.message });
    res.status(401).json({ erro: 'Não foi possível validar o login com Google.' });
  }
};

// ── POST /api/auth/esqueci-senha ─────────────────────────────────────────────
exports.esqueciSenha = async (req, res) => {
  try {
    const { email: emailInput } = req.body;
    if (!emailInput) return res.status(400).json({ erro: 'E-mail obrigatorio.' });

    const usuario = await Usuario.findOne({ where: { email: emailInput.toLowerCase().trim() } });

    // Sempre responde com a mesma mensagem (nao revela se e-mail existe)
    const respostaGenerica = {
      mensagem: 'Se este e-mail estiver cadastrado, voce recebera as instrucoes de recuperacao.',
    };

    if (!usuario) return res.json(respostaGenerica);

    const token_reset_senha = gerarTokenSeguro();
    const token_reset_exp   = new Date(Date.now() + 60 * 60 * 1000); // 1 hora

    await usuario.update({ token_reset_senha, token_reset_exp });
    await email.enviarResetSenha(usuario.email, usuario.nome, token_reset_senha);

    logger.info('Reset de senha solicitado', { id: usuario.id });
    res.json(respostaGenerica);
  } catch (err) {
    logger.error('Erro ao solicitar reset de senha', { erro: err.message });
    res.status(500).json({ erro: 'Erro ao processar solicitacao.' });
  }
};

// ── POST /api/auth/redefinir-senha ───────────────────────────────────────────
exports.redefinirSenha = async (req, res) => {
  try {
    const { token, nova_senha } = req.body;

    if (!token || !nova_senha)
      return res.status(400).json({ erro: 'Token e nova senha sao obrigatorios.' });

    if (nova_senha.length < 8)
      return res.status(400).json({ erro: 'Senha deve ter pelo menos 8 caracteres.' });

    if (!/(?=.*[a-zA-Z])(?=.*\d)/.test(nova_senha))
      return res.status(400).json({ erro: 'A senha deve conter letras e numeros.' });

    const usuario = await Usuario.findOne({ where: { token_reset_senha: token } });

    if (!usuario)
      return res.status(400).json({ erro: 'Token invalido ou ja utilizado.' });

    if (new Date() > usuario.token_reset_exp)
      return res.status(400).json({ erro: 'Token expirado. Solicite um novo link de recuperacao.' });

    const senha_hash = await bcrypt.hash(nova_senha, 12);

    await usuario.update({
      senha_hash,
      token_reset_senha: null,
      token_reset_exp:   null,
    });

    // Avisa por e-mail que a senha foi alterada
    await email.enviarConfirmacaoSenhaAlterada(usuario.email, usuario.nome);

    logger.info('Senha redefinida via reset', { id: usuario.id });
    res.json({ mensagem: 'Senha redefinida com sucesso! Faca login com a nova senha.' });
  } catch (err) {
    logger.error('Erro ao redefinir senha', { erro: err.message });
    res.status(500).json({ erro: 'Erro ao redefinir senha.' });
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
    res.status(500).json({ erro: err.message });
  }
};

// ── PATCH /api/auth/perfil ───────────────────────────────────────────────────
exports.atualizarPerfil = async (req, res) => {
  try {
    const { nome, senha_atual, nova_senha } = req.body;
    const usuario = await Usuario.findByPk(req.usuario.id);
    const updates = {};

    if (nome?.trim()) updates.nome = nome.trim();

    if (nova_senha) {
      if (!senha_atual)
        return res.status(400).json({ erro: 'Informe a senha atual para altera-la.' });

      if (nova_senha.length < 8)
        return res.status(400).json({ erro: 'Nova senha deve ter pelo menos 8 caracteres.' });

      if (!/(?=.*[a-zA-Z])(?=.*\d)/.test(nova_senha))
        return res.status(400).json({ erro: 'A nova senha deve conter letras e numeros.' });

      const ok = await bcrypt.compare(senha_atual, usuario.senha_hash);
      if (!ok) return res.status(401).json({ erro: 'Senha atual incorreta.' });

      updates.senha_hash = await bcrypt.hash(nova_senha, 12);

      // Notifica alteracao de senha
      await email.enviarConfirmacaoSenhaAlterada(usuario.email, usuario.nome);
    }

    if (!Object.keys(updates).length)
      return res.status(400).json({ erro: 'Nenhum dado para atualizar.' });

    await usuario.update(updates);
    logger.info('Perfil atualizado', { id: usuario.id });

    res.json({ mensagem: 'Perfil atualizado com sucesso.' });
  } catch (err) {
    logger.error('Erro ao atualizar perfil', { erro: err.message });
    res.status(500).json({ erro: 'Erro ao atualizar perfil.' });
  }
};
