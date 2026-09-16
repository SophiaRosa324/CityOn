const { Op, QueryTypes } = require('sequelize');
const { sequelize, Ocorrencia, Status, Categoria, Bairro,
        Usuario, HistoricoStatus, Imagem, AuditoriaLogin, ChamadoExclusao } = require('../models');
const logger = require('../utils/logger');
const { ficaEmSorocaba } = require('../utils/geografia');

const isSuperAdmin = (req) => req.usuario && req.usuario.papel === 'super_admin';

const NAO_DELETADO = { deletado_em: null };

const includeBase = [
  { model: Status,    as: 'status' },
  { model: Categoria, as: 'categoria' },
  { model: Bairro,    as: 'bairro' },
  { model: Usuario,   as: 'usuario', attributes: ['id', 'nome'] },
  { model: Imagem,    as: 'imagens', attributes: ['id', 'url'] },
];

// GET /api/admin/stats
exports.stats = async (_req, res) => {
  try {
    const total      = await Ocorrencia.count({ where: NAO_DELETADO });
    const pendentes  = await Ocorrencia.count({ where: { status_id: 1, ...NAO_DELETADO } });
    const urgentes   = await Ocorrencia.count({ where: { status_id: 2, ...NAO_DELETADO } });
    const analise    = await Ocorrencia.count({ where: { status_id: 3, ...NAO_DELETADO } });
    const resolvidos = await Ocorrencia.count({ where: { status_id: 4, ...NAO_DELETADO } });
    const usuarios   = await Usuario.count({ where: { papel: 'cidadao' } });
    const deletadas  = await Ocorrencia.count({ where: { deletado_em: { [Op.ne]: null } } });
    res.json({ total, pendentes, urgentes, analise, resolvidos, usuarios, deletadas });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// GET /api/admin/graficos
exports.graficos = async (req, res) => {
  try {
    const { periodo = 7 } = req.query; // dias

    const porCategoria = await sequelize.query(
      `SELECT c.id, c.nome, c.icone, COUNT(o.id)::int AS total
       FROM "Categorias" c
       LEFT JOIN "Ocorrencias" o ON o.categoria_id = c.id AND o.deletado_em IS NULL
       GROUP BY c.id ORDER BY total DESC`,
      { type: QueryTypes.SELECT }
    );

    const porStatus = await sequelize.query(
      `SELECT s.id, s.nome, s.cor, COUNT(o.id)::int AS total
       FROM "Status" s
       LEFT JOIN "Ocorrencias" o ON o.status_id = s.id AND o.deletado_em IS NULL
       GROUP BY s.id ORDER BY s.id`,
      { type: QueryTypes.SELECT }
    );

    const porBairro = await sequelize.query(
      `SELECT b.id, b.nome, COUNT(o.id)::int AS total
       FROM "Bairros" b
       JOIN "Ocorrencias" o ON o.bairro_id = b.id AND o.deletado_em IS NULL
       GROUP BY b.id ORDER BY total DESC LIMIT 5`,
      { type: QueryTypes.SELECT }
    );

    const tendencia = await sequelize.query(
      `SELECT TO_CHAR(criado_em::date, 'YYYY-MM-DD') AS data, COUNT(*)::int AS total
       FROM "Ocorrencias"
       WHERE criado_em >= NOW() - INTERVAL '${Number(periodo) - 1} days'
         AND deletado_em IS NULL
       GROUP BY criado_em::date ORDER BY criado_em::date`,
      { type: QueryTypes.SELECT }
    );

    // Heatmap: ocorrências por hora do dia
    const porHora = await sequelize.query(
      `SELECT EXTRACT(HOUR FROM criado_em)::int AS hora, COUNT(*)::int AS total
       FROM "Ocorrencias" WHERE deletado_em IS NULL
       GROUP BY hora ORDER BY hora`,
      { type: QueryTypes.SELECT }
    );

    // Estatísticas por categoria com % resolvidas
    const categoriaStats = await sequelize.query(
      `SELECT c.nome,
              COUNT(o.id)::int AS total,
              COUNT(CASE WHEN o.status_id = 4 THEN 1 END)::int AS resolvidas,
              ROUND(COUNT(CASE WHEN o.status_id = 4 THEN 1 END)::numeric /
                NULLIF(COUNT(o.id), 0) * 100, 1)::float AS taxa_resolucao
       FROM "Categorias" c
       LEFT JOIN "Ocorrencias" o ON o.categoria_id = c.id AND o.deletado_em IS NULL
       GROUP BY c.id, c.nome ORDER BY total DESC`,
      { type: QueryTypes.SELECT }
    );

    res.json({
      porCategoria: porCategoria.map(r => ({
        categoria: { nome: r.nome, icone: r.icone },
        dataValues: { total: r.total },
      })),
      porStatus: porStatus.map(r => ({
        status: { nome: r.nome, cor: r.cor },
        dataValues: { total: r.total },
      })),
      porBairro: porBairro.map(r => ({
        bairro: { nome: r.nome },
        dataValues: { total: r.total },
      })),
      tendencia,
      porHora,
      categoriaStats,
    });
  } catch (err) {
    logger.error('Erro nos gráficos', { erro: err.message });
    res.status(500).json({ erro: err.message });
  }
};

// GET /api/admin/ocorrencias
exports.listar = async (req, res) => {
  try {
    const {
      q, status_id, categoria_id, bairro_id,
      page = 1, limit = 15,
      incluir_deletadas = false,
      order_by = 'recente',
    } = req.query;

    const where = incluir_deletadas === 'true' ? {} : NAO_DELETADO;
    if (status_id)    where.status_id    = status_id;
    if (categoria_id) where.categoria_id = categoria_id;
    if (bairro_id)    where.bairro_id    = bairro_id;
    if (q) where[Op.or] = [
      { titulo:   { [Op.iLike]: `%${q}%` } },
      { endereco: { [Op.iLike]: `%${q}%` } },
    ];

    const order = order_by === 'votos'
      ? [['votos', 'DESC']]
      : [['criado_em', 'DESC']];

    const offset = (Number(page) - 1) * Number(limit);
    const { count, rows } = await Ocorrencia.findAndCountAll({
      where, include: includeBase, order,
      limit: Number(limit), offset,
    });

    res.json({ total: count, pagina: Number(page), dados: rows });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// PATCH /api/admin/ocorrencias/:id/status
exports.atualizarStatus = async (req, res) => {
  try {
    const { status_id, observacao } = req.body;
    if (!status_id) return res.status(400).json({ erro: 'status_id é obrigatório.' });

    const statusExiste = await Status.findByPk(status_id);
    if (!statusExiste) return res.status(400).json({ erro: 'Status inválido.' });

    const ocorrencia = await Ocorrencia.findOne({
      where: { id: req.params.id, ...NAO_DELETADO },
    });
    if (!ocorrencia) return res.status(404).json({ erro: 'Ocorrência não encontrada.' });

    await ocorrencia.update({ status_id });
    await HistoricoStatus.create({
      ocorrencia_id: ocorrencia.id,
      status_id,
      usuario_id: req.usuario.id,
      observacao: observacao || null,
    });

    logger.info('Status atualizado', { id: ocorrencia.id, novo_status: status_id, admin: req.usuario.id });

    const atualizada = await Ocorrencia.findByPk(ocorrencia.id, { include: includeBase });
    res.json(atualizada);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// PATCH /api/admin/ocorrencias/:id — editar qualquer campo (somente super_admin)
exports.editarOcorrencia = async (req, res) => {
  try {
    if (req.usuario.papel === 'admin') {
      return res.status(403).json({
        erro: 'Apenas o administrador do sistema pode editar os dados da ocorrência. Abra um chamado para solicitar a ação.',
      });
    }

    const ocorrencia = await Ocorrencia.findOne({
      where: { id: req.params.id, ...NAO_DELETADO },
    });
    if (!ocorrencia) return res.status(404).json({ erro: 'Ocorrência não encontrada.' });

    const { titulo, descricao, endereco, categoria_id, bairro_id, latitude, longitude } = req.body;
    if (latitude != null || longitude != null) {
      const novaLatitude = latitude ?? ocorrencia.latitude;
      const novaLongitude = longitude ?? ocorrencia.longitude;
      if (!ficaEmSorocaba(novaLatitude, novaLongitude))
        return res.status(400).json({ erro: 'A localização deve estar dentro de Sorocaba.' });
    }
    const updates = {};
    if (titulo)        updates.titulo       = titulo.trim();
    if (descricao != null) updates.descricao = descricao;
    if (endereco != null)  updates.endereco  = endereco;
    if (categoria_id)  updates.categoria_id = categoria_id;
    if (bairro_id != null) updates.bairro_id = bairro_id || null;
    if (latitude)      updates.latitude     = latitude;
    if (longitude)     updates.longitude    = longitude;

    await ocorrencia.update(updates);
    logger.info('Ocorrência editada pelo admin do sistema', { id: ocorrencia.id, admin: req.usuario.id });

    const atualizada = await Ocorrencia.findByPk(ocorrencia.id, { include: includeBase });
    res.json(atualizada);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// POST /api/admin/ocorrencias/:id/chamado-exclusao
exports.abrirChamadoExclusao = async (req, res) => {
  try {
    if (req.usuario.papel !== 'admin') {
      return res.status(403).json({ erro: 'Somente admins de status podem abrir chamados de exclusão.' });
    }

    const ocorrencia = await Ocorrencia.findOne({ where: { id: req.params.id, ...NAO_DELETADO } });
    if (!ocorrencia) return res.status(404).json({ erro: 'Ocorrência não encontrada.' });

    const { motivo } = req.body;
    if (!motivo || !String(motivo).trim()) {
      return res.status(400).json({ erro: 'Descreva o motivo do chamado para o administrador do sistema.' });
    }

    const chamado = await ChamadoExclusao.create({
      ocorrencia_id: ocorrencia.id,
      usuario_id: req.usuario.id,
      motivo: String(motivo).trim(),
      status: 'aberto',
    });

    logger.info('Chamado de exclusão criado', { id: chamado.id, ocorrencia_id: ocorrencia.id, admin: req.usuario.id });
    res.status(201).json({
      mensagem: 'Chamado aberto para o administrador do sistema avaliar a exclusão da ocorrência.',
      chamado,
    });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

exports.listarChamadosExclusao = async (req, res) => {
  try {
    if (!isSuperAdmin(req)) {
      return res.status(403).json({ erro: 'Apenas o administrador do sistema pode visualizar chamados de exclusão.' });
    }

    const { status } = req.query;
    const where = {};
    if (status) where.status = status;

    const chamados = await ChamadoExclusao.findAll({
      where,
      include: [
        { model: Ocorrencia, as: 'ocorrencia', attributes: ['id', 'titulo', 'descricao', 'status_id', 'deletado_em'] },
        { model: Usuario, as: 'usuario', attributes: ['id', 'nome', 'email'] },
      ],
      order: [['criado_em', 'DESC']],
    });

    res.json(chamados);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

exports.atualizarStatusChamadoExclusao = async (req, res) => {
  try {
    if (!isSuperAdmin(req)) {
      return res.status(403).json({ erro: 'Apenas o administrador do sistema pode avaliar chamados de exclusão.' });
    }

    const { status } = req.body;
    if (!['aprovado', 'rejeitado'].includes(status)) {
      return res.status(400).json({ erro: 'Status do chamado inválido.' });
    }

    const chamado = await ChamadoExclusao.findByPk(req.params.id, {
      include: [
        { model: Ocorrencia, as: 'ocorrencia' },
        { model: Usuario, as: 'usuario', attributes: ['id', 'nome', 'email'] },
      ],
    });

    if (!chamado) return res.status(404).json({ erro: 'Chamado não encontrado.' });

    await chamado.update({ status });

    if (status === 'aprovado') {
      const ocorrencia = await Ocorrencia.findByPk(chamado.ocorrencia_id);
      if (ocorrencia && ocorrencia.deletado_em === null) {
        await ocorrencia.update({ deletado_em: new Date() });
      }
      logger.info('Chamado de exclusão aprovado', { id: chamado.id, ocorrencia_id: chamado.ocorrencia_id, admin: req.usuario.id });
    } else {
      logger.info('Chamado de exclusão rejeitado', { id: chamado.id, ocorrencia_id: chamado.ocorrencia_id, admin: req.usuario.id });
    }

    res.json({ mensagem: status === 'aprovado' ? 'Chamado aprovado e ocorrência removida.' : 'Chamado rejeitado.' });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// DELETE /api/admin/ocorrencias/:id — soft delete somente pelo super_admin
exports.deletarOcorrencia = async (req, res) => {
  try {
    if (req.usuario.papel === 'admin') {
      return res.status(403).json({
        erro: 'A exclusão precisa ser aprovada pelo administrador do sistema. Abra um chamado para solicitar a remoção.',
      });
    }

    const ocorrencia = await Ocorrencia.findByPk(req.params.id);
    if (!ocorrencia) return res.status(404).json({ erro: 'Ocorrência não encontrada.' });

    await ocorrencia.update({ deletado_em: new Date() });
    logger.info('Ocorrência deletada pelo administrador do sistema', { id: ocorrencia.id, admin: req.usuario.id });
    res.json({ mensagem: 'Ocorrência removida.' });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// GET /api/admin/usuarios
exports.listarUsuarios = async (req, res) => {
  try {
    const { q, papel, page = 1, limit = 20 } = req.query;
    const where = {};
    if (papel) where.papel = papel;
    if (q) where[Op.or] = [
      { nome:  { [Op.iLike]: `%${q}%` } },
      { email: { [Op.iLike]: `%${q}%` } },
    ];

    const offset = (Number(page) - 1) * Number(limit);
    const { count, rows } = await Usuario.findAndCountAll({
      where,
      attributes: ['id', 'nome', 'email', 'papel', 'criado_em', 'ultimo_acesso', 'ultimo_ip'],
      order: [['criado_em', 'DESC']],
      limit: Number(limit), offset,
    });

    res.json({ total: count, pagina: Number(page), dados: rows });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// PATCH /api/admin/usuarios/:id/papel
exports.alterarPapel = async (req, res) => {
  try {
    const { papel } = req.body;
    if (!['cidadao', 'admin', 'super_admin'].includes(papel))
      return res.status(400).json({ erro: 'Papel inválido.' });

    const usuario = await Usuario.findByPk(req.params.id);
    if (!usuario) return res.status(404).json({ erro: 'Usuário não encontrado.' });

    // Impede admin de rebaixar a si mesmo
    if (usuario.id === req.usuario.id)
      return res.status(400).json({ erro: 'Você não pode alterar o próprio papel.' });

    await usuario.update({ papel });
    logger.info('Papel alterado', { usuario_id: usuario.id, novo_papel: papel, admin: req.usuario.id });
    res.json({ mensagem: `Papel alterado para ${papel}.` });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// GET /api/admin/auditoria-login
exports.auditoriaLogin = async (req, res) => {
  try {
    const { page = 1, limit = 30, sucesso } = req.query;
    const where = {};
    if (sucesso !== undefined) where.sucesso = sucesso === 'true';

    const offset = (Number(page) - 1) * Number(limit);
    const { count, rows } = await AuditoriaLogin.findAndCountAll({
      where,
      order: [['criado_em', 'DESC']],
      limit: Number(limit), offset,
    });

    res.json({ total: count, pagina: Number(page), dados: rows });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// Helpers de listagem
exports.listarCategorias = async (_req, res) => {
  try { res.json(await Categoria.findAll({ order: [['nome', 'ASC']] })); }
  catch (err) { res.status(500).json({ erro: err.message }); }
};
exports.listarStatus = async (_req, res) => {
  try { res.json(await Status.findAll()); }
  catch (err) { res.status(500).json({ erro: err.message }); }
};
exports.listarBairros = async (_req, res) => {
  try { res.json(await Bairro.findAll({ order: [['nome', 'ASC']] })); }
  catch (err) { res.status(500).json({ erro: err.message }); }
};
