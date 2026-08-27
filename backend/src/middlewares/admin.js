module.exports = (req, res, next) => {
  if (req.usuario && ['admin', 'super_admin'].includes(req.usuario.papel)) return next();
  res.status(403).json({ erro: 'Acesso restrito a administradores.' });
};
