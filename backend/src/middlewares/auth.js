const jwt = require('jsonwebtoken');
const { Usuario } = require('../models');

module.exports = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ erro: 'Token não fornecido.' });
  }
  const token = header.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const usuario = await Usuario.findByPk(decoded.id, {
      attributes: ['id', 'nome', 'email', 'papel'],
    });
    if (!usuario) return res.status(401).json({ erro: 'Usuário não encontrado.' });
    req.usuario = usuario;
    next();
  } catch {
    res.status(401).json({ erro: 'Token inválido ou expirado.' });
  }
};
