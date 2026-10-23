const { Op, QueryTypes } = require('sequelize');
const { sequelize, Ocorrencia, Status, Categoria, Bairro,
        Usuario, HistoricoStatus, Imagem, AuditoriaLogin, ChamadoExclusao } = require('../models');
const logger = require('../utils/logger');
const responderErroInterno = require('../utils/responderErroInterno');
const { ficaEmSorocaba } = require('../utils/geografia');

const isSuperAdmin = (req) => req.usuario && req.usuario.papel === 'super_admin';
const DASHBOARD_TIME_ZONE = 'America/Sao_Paulo';

function dateInDashboardTimeZone(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: DASHBOARD_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date).reduce((values, part) => {
    if (part.type !== 'literal') values[part.type] = part.value;
    return values;
  }, {});
  return `${parts.year}-${parts.month}-${parts.day}`;
}

const NAO_DELETADO = { deletado_em: null };

function granularidadeDashboard(dias) {
  if (dias <= 31) return 'dia';
  if (dias <= 180) return 'semana';
  return 'mes';
}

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
    responderErroInterno(res, err);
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
    responderErroInterno(res, err);
  }
};

// GET /api/admin/dashboard
exports.dashboard = async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store, max-age=0');
    const hoje = dateInDashboardTimeZone(new Date());
    const dataInicialPadrao = dateInDashboardTimeZone(
      new Date(Date.now() - 29 * 24 * 60 * 60 * 1000)
    );
    const inicio = req.query.inicio || dataInicialPadrao;
    const fim = req.query.fim || hoje;
    const validarData = (valor) => {
      if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
      const data = new Date(`${valor}T00:00:00.000Z`);
      return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === valor;
    };

    if (!validarData(inicio) || !validarData(fim) || inicio > fim) {
      return res.status(400).json({ erro: 'Informe um período válido no formato AAAA-MM-DD.' });
    }

    const filtros = { inicio, fim };
    const dataLocalCriacao = `(o.criado_em AT TIME ZONE '${DASHBOARD_TIME_ZONE}')::date`;
    let where = `o.deletado_em IS NULL AND ${dataLocalCriacao} BETWEEN CAST(:inicio AS date) AND CAST(:fim AS date)`;

    const validarId = (valor) => {
      if (valor === undefined || valor === '') return null;
      if (!/^\d+$/.test(String(valor)) || Number(valor) < 1) return false;
      return Number(valor);
    };
    const bairroId = validarId(req.query.bairro_id);
    const categoriaId = validarId(req.query.categoria_id);
    if (bairroId === false || categoriaId === false) {
      return res.status(400).json({ erro: 'Bairro ou categoria inválida.' });
    }
    if (bairroId !== null) {
      where += ` AND EXISTS (
        SELECT 1 FROM "Bairros" bairro_filtro
        WHERE bairro_filtro.id = o.bairro_id
          AND LOWER(BTRIM(bairro_filtro.nome)) = (
            SELECT LOWER(BTRIM(bairro_selecionado.nome))
            FROM "Bairros" bairro_selecionado WHERE bairro_selecionado.id = :bairroId
          )
      )`;
      filtros.bairroId = bairroId;
    }
    if (categoriaId !== null) {
      where += ' AND o.categoria_id = :categoriaId';
      filtros.categoriaId = categoriaId;
    }
    const whereAtributos = where.replace(
      `AND ${dataLocalCriacao} BETWEEN CAST(:inicio AS date) AND CAST(:fim AS date)`,
      ''
    );
    const inicioData = new Date(`${inicio}T00:00:00.000Z`);
    const fimData = new Date(`${fim}T00:00:00.000Z`);
    const diasPeriodo = Math.round((fimData - inicioData) / 86400000) + 1;
    const granularidade = granularidadeDashboard(diasPeriodo);
    const anteriorFim = new Date(inicioData.getTime() - 86400000).toISOString().slice(0, 10);
    const anteriorInicio = new Date(
      inicioData.getTime() - diasPeriodo * 86400000
    ).toISOString().slice(0, 10);
    const filtrosComAnterior = { ...filtros, anteriorInicio, anteriorFim };

    const [indicadores] = await sequelize.query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE o.status_id = 1)::int AS pendentes,
              COUNT(*) FILTER (WHERE o.status_id = 2)::int AS urgentes,
              COUNT(*) FILTER (WHERE o.status_id = 3)::int AS em_analise,
              COUNT(*) FILTER (WHERE o.status_id = 4)::int AS resolvidos,
              COUNT(DISTINCT o.usuario_id)::int AS participantes
       FROM "Ocorrencias" o WHERE ${where}`,
      { type: QueryTypes.SELECT, replacements: filtros }
    );

    const [porStatus, porCategoria, porBairro, tendencia, categorias, bairros] = await Promise.all([
      sequelize.query(
        `SELECT s.nome, s.cor, COUNT(o.id)::int AS total
         FROM "Status" s LEFT JOIN "Ocorrencias" o
           ON o.status_id = s.id AND ${where}
         GROUP BY s.id ORDER BY s.id`,
        { type: QueryTypes.SELECT, replacements: filtros }
      ),
      sequelize.query(
        `SELECT c.id, c.nome, COUNT(o.id)::int AS total
         FROM "Categorias" c LEFT JOIN "Ocorrencias" o
           ON o.categoria_id = c.id AND ${where}
         GROUP BY c.id ORDER BY total DESC, c.nome`,
        { type: QueryTypes.SELECT, replacements: filtros }
      ),
      sequelize.query(
        `SELECT COALESCE(MIN(b.id), 0)::int AS id,
                COALESCE(NULLIF(MIN(BTRIM(b.nome)), ''), 'Não informado') AS nome,
                COUNT(o.id)::int AS total
         FROM "Ocorrencias" o LEFT JOIN "Bairros" b ON b.id = o.bairro_id
         WHERE ${where}
         GROUP BY LOWER(NULLIF(BTRIM(b.nome), ''))
         ORDER BY total DESC, LOWER(COALESCE(NULLIF(MIN(BTRIM(b.nome)), ''), 'Não informado'))`,
        { type: QueryTypes.SELECT, replacements: filtros }
      ),
      sequelize.query(
        granularidade === 'dia'
          ? `SELECT TO_CHAR(d.dia::date, 'YYYY-MM-DD') AS data, COUNT(o.id)::int AS total
             FROM generate_series(CAST(:inicio AS date), CAST(:fim AS date), INTERVAL '1 day') AS d(dia)
             LEFT JOIN "Ocorrencias" o ON ${dataLocalCriacao} = d.dia::date AND ${where}
             GROUP BY d.dia ORDER BY d.dia`
          : granularidade === 'semana'
            ? `WITH periodos AS (
                 SELECT d.dia::date AS inicio
                 FROM generate_series(CAST(:inicio AS date), CAST(:fim AS date), INTERVAL '7 days') AS d(dia)
               )
               SELECT TO_CHAR(periodos.inicio, 'YYYY-MM-DD') AS data, COUNT(o.id)::int AS total
               FROM periodos
               LEFT JOIN "Ocorrencias" o
                 ON ${dataLocalCriacao} >= periodos.inicio
                AND ${dataLocalCriacao} < LEAST(periodos.inicio + 7, CAST(:fim AS date) + 1)
                AND ${where}
               GROUP BY periodos.inicio ORDER BY periodos.inicio`
            : `WITH periodos AS (
                 SELECT date_trunc('month', d.mes)::date AS inicio
                 FROM generate_series(
                   date_trunc('month', CAST(:inicio AS date)),
                   date_trunc('month', CAST(:fim AS date)),
                   INTERVAL '1 month'
                 ) AS d(mes)
               )
               SELECT TO_CHAR(periodos.inicio, 'YYYY-MM-DD') AS data, COUNT(o.id)::int AS total
               FROM periodos
               LEFT JOIN "Ocorrencias" o
                 ON ${dataLocalCriacao} >= GREATEST(periodos.inicio, CAST(:inicio AS date))
                AND ${dataLocalCriacao} < LEAST(periodos.inicio + INTERVAL '1 month', CAST(:fim AS date) + 1)
                AND ${where}
               GROUP BY periodos.inicio ORDER BY periodos.inicio`,
        { type: QueryTypes.SELECT, replacements: filtros }
      ),
      Categoria.findAll({ attributes: ['id', 'nome'], order: [['nome', 'ASC']] }),
      sequelize.query(
        `SELECT DISTINCT ON (LOWER(BTRIM(b.nome)))
                b.id::int AS id, BTRIM(b.nome) AS nome
         FROM "Bairros" b
         WHERE b.nome IS NOT NULL AND BTRIM(b.nome) <> ''
           AND EXISTS (
             SELECT 1 FROM "Ocorrencias" o
             WHERE o.bairro_id = b.id
               AND o.deletado_em IS NULL
           )
         ORDER BY LOWER(BTRIM(b.nome)), b.id`,
        { type: QueryTypes.SELECT }
      ),
    ]);

    const [atendimento, qualidade, qualidadeAtualizacao, semSolucao, demanda, comparativo] = await Promise.all([
      sequelize.query(
        `WITH tempos AS (
           SELECT o.id, o.criado_em,
                  MIN(h.criado_em) FILTER (WHERE h.status_id <> 1) AS primeiro_atendimento,
                  MIN(h.criado_em) FILTER (WHERE h.status_id = 4) AS resolvido_em
           FROM "Ocorrencias" o
           LEFT JOIN "HistoricoStatus" h ON h.ocorrencia_id = o.id
           WHERE ${where}
           GROUP BY o.id
         )
         SELECT
           COUNT(*) FILTER (WHERE primeiro_atendimento IS NOT NULL)::int AS com_atendimento,
           ROUND(AVG(EXTRACT(EPOCH FROM (primeiro_atendimento - criado_em)) / 86400)::numeric, 2)::float AS media_atendimento_dias,
           ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP
             (ORDER BY EXTRACT(EPOCH FROM (primeiro_atendimento - criado_em)) / 86400)
             FILTER (WHERE primeiro_atendimento IS NOT NULL))::numeric, 2)::float AS mediana_atendimento_dias,
           COUNT(*) FILTER (WHERE resolvido_em IS NOT NULL)::int AS com_resolucao,
           ROUND(AVG(EXTRACT(EPOCH FROM (resolvido_em - criado_em)) / 86400)::numeric, 2)::float AS media_resolucao_dias,
           ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP
             (ORDER BY EXTRACT(EPOCH FROM (resolvido_em - criado_em)) / 86400)
             FILTER (WHERE resolvido_em IS NOT NULL))::numeric, 2)::float AS mediana_resolucao_dias
         FROM tempos`,
        { type: QueryTypes.SELECT, replacements: filtros }
      ),
      sequelize.query(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE o.bairro_id IS NULL)::int AS sem_bairro,
           COUNT(*) FILTER (WHERE o.categoria_id IS NULL)::int AS sem_categoria,
           COUNT(*) FILTER (WHERE o.atualizado_em IS NULL)::int AS sem_atualizacao_registrada
         FROM "Ocorrencias" o WHERE ${where}`,
        { type: QueryTypes.SELECT, replacements: filtros }
      ),
      sequelize.query(
        `SELECT
           COUNT(*) FILTER (WHERE o.status_id IS DISTINCT FROM 4)::int AS abertas_total,
           COUNT(*) FILTER (
             WHERE o.status_id IS DISTINCT FROM 4
               AND COALESCE(o.atualizado_em, o.criado_em) < NOW() - INTERVAL '30 days'
           )::int AS sem_atualizacao_30_dias
         FROM "Ocorrencias" o WHERE ${whereAtributos}`,
        { type: QueryTypes.SELECT, replacements: filtros }
      ),
      sequelize.query(
        `SELECT o.id, o.titulo, s.nome AS status,
                ROUND(EXTRACT(EPOCH FROM (NOW() - o.criado_em)) / 86400, 1)::float AS dias_desde_registro,
                o.criado_em
         FROM "Ocorrencias" o
         JOIN "Status" s ON s.id = o.status_id
         WHERE ${where} AND o.status_id <> 4
         ORDER BY o.criado_em ASC LIMIT 50`,
        { type: QueryTypes.SELECT, replacements: filtros }
      ),
      sequelize.query(
        `WITH periodos AS (
           SELECT ${granularidade === 'dia'
             ? "d.inicio::date"
             : granularidade === 'semana'
               ? "d.inicio::date"
               : "date_trunc('month', d.inicio)::date"} AS inicio
           FROM generate_series(
             ${granularidade === 'mes' ? "date_trunc('month', CAST(:inicio AS date))" : "CAST(:inicio AS date)"},
             CAST(:fim AS date),
             INTERVAL '${granularidade === 'dia' ? '1 day' : granularidade === 'semana' ? '7 days' : '1 month'}'
           ) AS d(inicio)
         ), registradas AS (
           SELECT ${granularidade === 'dia'
             ? `${dataLocalCriacao}`
             : granularidade === 'semana'
               ? `CAST(:inicio AS date) + (((${dataLocalCriacao} - CAST(:inicio AS date)) / 7)::int * 7)`
               : `date_trunc('month', ${dataLocalCriacao})::date`} AS inicio, COUNT(*)::int AS total
           FROM "Ocorrencias" o WHERE ${where}
           GROUP BY 1
         ), resolvidas AS (
           SELECT ${granularidade === 'dia'
             ? `(h.criado_em AT TIME ZONE '${DASHBOARD_TIME_ZONE}')::date`
             : granularidade === 'semana'
               ? `CAST(:inicio AS date) + ((((h.criado_em AT TIME ZONE '${DASHBOARD_TIME_ZONE}')::date - CAST(:inicio AS date)) / 7)::int * 7)`
               : `date_trunc('month', (h.criado_em AT TIME ZONE '${DASHBOARD_TIME_ZONE}')::date)::date`} AS inicio,
                  COUNT(DISTINCT h.ocorrencia_id)::int AS total
           FROM "HistoricoStatus" h
           JOIN "Ocorrencias" o ON o.id = h.ocorrencia_id
           WHERE h.status_id = 4 AND ${whereAtributos}
             AND (h.criado_em AT TIME ZONE '${DASHBOARD_TIME_ZONE}')::date
               BETWEEN CAST(:inicio AS date) AND CAST(:fim AS date)
           GROUP BY 1
         )
         SELECT TO_CHAR(periodos.inicio, 'YYYY-MM-DD') AS data,
                COALESCE(registradas.total, 0)::int AS registradas,
                COALESCE(resolvidas.total, 0)::int AS resolvidas
         FROM periodos
         LEFT JOIN registradas ON registradas.inicio = periodos.inicio
         LEFT JOIN resolvidas ON resolvidas.inicio = periodos.inicio
         ORDER BY periodos.inicio`,
        { type: QueryTypes.SELECT, replacements: filtros }
      ),
      sequelize.query(
        `SELECT
           (SELECT COUNT(*)::int FROM "Ocorrencias" o
            WHERE ${whereAtributos}
              AND ${dataLocalCriacao} BETWEEN CAST(:anteriorInicio AS date) AND CAST(:anteriorFim AS date)) AS total_anterior,
           (SELECT COUNT(*)::int FROM "HistoricoStatus" h
            JOIN "Ocorrencias" o ON o.id = h.ocorrencia_id
            WHERE h.status_id = 4 AND ${whereAtributos}
              AND (h.criado_em AT TIME ZONE '${DASHBOARD_TIME_ZONE}')::date
                BETWEEN CAST(:anteriorInicio AS date) AND CAST(:anteriorFim AS date)) AS resolvidas_anterior`,
        { type: QueryTypes.SELECT, replacements: filtrosComAnterior }
      ),
    ]);

    const nomeBairro = bairroId === null ? null : bairros.find(b => b.id === bairroId)?.nome || null;
    const nomeCategoria = categoriaId === null ? null : categorias.find(c => c.id === categoriaId)?.nome || null;
    if ((bairroId !== null && !nomeBairro) || (categoriaId !== null && !nomeCategoria)) {
      return res.status(400).json({ erro: 'Bairro ou categoria não encontrado.' });
    }

    const total = indicadores.total;
    res.json({
      atualizadoEm: new Date().toISOString(),
      periodo: { inicio, fim },
      filtros: { bairroId, bairro: nomeBairro, categoriaId, categoria: nomeCategoria },
      granularidade,
      indicadores: {
        ...indicadores,
        taxaResolucao: total ? Math.round((indicadores.resolvidos / total) * 1000) / 10 : 0,
      },
      porStatus,
      porCategoria,
      porBairro,
      tendencia,
      opcoes: { categorias, bairros },
      fusoHorario: DASHBOARD_TIME_ZONE,
      atendimento: atendimento[0],
      qualidade: {
        ...qualidade[0],
        ...qualidadeAtualizacao[0],
        regraAtualizacaoDias: 30,
      },
      semSolucao,
      demanda,
      comparativo: {
        periodoAnterior: { inicio: anteriorInicio, fim: anteriorFim },
        ...comparativo[0],
      },
    });
  } catch (err) {
    responderErroInterno(res, err);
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
    responderErroInterno(res, err);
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
    responderErroInterno(res, err);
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
    if (bairro_id != null) {
      if (bairro_id === '') {
        updates.bairro_id = null;
      } else {
        const novoBairroId = Number(bairro_id);
        if (!Number.isInteger(novoBairroId) || novoBairroId < 1 || !(await Bairro.findByPk(novoBairroId))) {
          return res.status(400).json({ erro: 'Bairro inválido.' });
        }
        updates.bairro_id = novoBairroId;
      }
    }
    if (latitude)      updates.latitude     = latitude;
    if (longitude)     updates.longitude    = longitude;

    await ocorrencia.update(updates);
    logger.info('Ocorrência editada pelo admin do sistema', { id: ocorrencia.id, admin: req.usuario.id });

    const atualizada = await Ocorrencia.findByPk(ocorrencia.id, { include: includeBase });
    res.json(atualizada);
  } catch (err) {
    responderErroInterno(res, err);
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
    responderErroInterno(res, err);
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
    responderErroInterno(res, err);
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
    responderErroInterno(res, err);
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
    responderErroInterno(res, err);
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
    responderErroInterno(res, err);
  }
};

// PATCH /api/admin/usuarios/:id/papel
exports.alterarPapel = async (req, res) => {
  try {
    if (req.usuario.papel !== 'super_admin') {
      return res.status(403).json({ erro: 'Somente o administrador do sistema pode alterar papéis.' });
    }

    const { papel } = req.body;
    if (!['cidadao', 'admin', 'super_admin'].includes(papel))
      return res.status(400).json({ erro: 'Papel inválido.' });

    const usuario = await Usuario.findByPk(req.params.id);
    if (!usuario) return res.status(404).json({ erro: 'Usuário não encontrado.' });

    // Impede admin de rebaixar a si mesmo
    if (usuario.id === req.usuario.id)
      return res.status(400).json({ erro: 'Você não pode alterar o próprio papel.' });

    await usuario.update({ papel });
    logger.info('Papel de usuário alterado.');
    res.json({ mensagem: `Papel alterado para ${papel}.` });
  } catch (err) {
    responderErroInterno(res, err);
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
    responderErroInterno(res, err);
  }
};

// Helpers de listagem
exports.listarCategorias = async (_req, res) => {
  try { res.json(await Categoria.findAll({ order: [['nome', 'ASC']] })); }
  catch (err) { responderErroInterno(res, err); }
};
exports.listarStatus = async (_req, res) => {
  try { res.json(await Status.findAll()); }
  catch (err) { responderErroInterno(res, err); }
};
exports.listarBairros = async (_req, res) => {
  try { res.json(await Bairro.findAll({ order: [['nome', 'ASC']] })); }
  catch (err) { responderErroInterno(res, err); }
};
