/**
 * Middleware de autenticação OPCIONAL.
 * Se o token for válido, injeta req.usuario.
 * Se não houver token ou for inválido, continua sem erro (req.usuario = null).
 * Usado em rotas públicas que têm comportamento diferente para logados.
 */
const jwt     = require('jsonwebtoken');
const { Usuario } = require('../models');

module.exports = async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next();

  try {
    const token   = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const usuario = await Usuario.findByPk(decoded.id, {
      attributes: ['id', 'nome', 'email', 'papel'],
    });
    req.usuario = usuario || null;
  } catch {
    req.usuario = null;
  }
  next();
};
