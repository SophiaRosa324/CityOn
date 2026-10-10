const logger = require('./logger');

module.exports = (res, erro) => {
  logger.error('Falha interna ao processar a requisição.', {
    tipo: erro instanceof Error ? erro.name : 'Erro desconhecido',
  });
  return res.status(500).json({ erro: 'Erro interno do servidor.' });
};
