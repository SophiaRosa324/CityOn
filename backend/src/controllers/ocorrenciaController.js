const path    = require('path');
const fs      = require('fs');
const { Op, fn, col, literal, QueryTypes } = require('sequelize');
const { sequelize, Ocorrencia, Imagem, Status, Categoria, Bairro,
        Usuario, HistoricoStatus, Voto, Favorito } = require('../models');
const logger = require('../utils/logger');
const responderErroInterno = require('../utils/responderErroInterno');
const { ficaEmSorocaba } = require('../utils/geografia');

// Filtro padrão: exclui soft-deleted
const NAO_DELETADO = { deletado_em: null };

const normalizarNomeBairro = (valor) => String(valor || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/\s+/g, ' ')
  .trim()
  .toLocaleLowerCase('pt-BR');

async function resolverBairroId(bairroId, bairroNome) {
  if (bairroId !== undefined && bairroId !== '') {
    const id = Number(bairroId);
    if (!Number.isInteger(id) || id < 1 || !(await Bairro.findByPk(id))) return false;
    return id;
  }

  const nome = String(bairroNome || '').replace(/\s+/g, ' ').trim();
  if (!nome) return null;
  if (nome.length > 100) return false;

  const normalizado = normalizarNomeBairro(nome);
  const existentes = await Bairro.findAll({ attributes: ['id', 'nome'] });
  const existente = existentes.find(item => normalizarNomeBairro(item.nome) === normalizado);
  if (existente) return existente.id;

  const novo = await Bairro.create({ nome, cidade: 'Sorocaba', estado: 'SP' });
  return novo.id;
}

const includeBase = [
  { model: Status,    as: 'status' },
  { model: Categoria, as: 'categoria' },
  { model: Bairro,    as: 'bairro' },
  { model: Usuario,   as: 'usuario', attributes: ['id', 'nome', 'avatar_url'] },
  { model: Imagem,    as: 'imagens', attributes: ['id', 'url'] },
];

// ── GET /api/ocorrencias ─────────────────────────────────────
exports.listar = async (req, res) => {
  try {
    const {
      status_id, categoria_id, bairro_id, q,
      page = 1, limit = 20,
      lat, lng, raio_km,       // pesquisa por proximidade
      order_by = 'recente',    // recente | votos
    } = req.query;

    const where = { ...NAO_DELETADO };
    if (status_id)    where.status_id    = status_id;
    if (categoria_id) where.categoria_id = categoria_id;
    if (bairro_id)    where.bairro_id    = bairro_id;
    if (q)            where.titulo       = { [Op.iLike]: `%${q}%` };

    // Pesquisa por proximidade usando fórmula de Haversine
    let distanciaSql = null;
    if (lat && lng) {
      const raio = Number(raio_km) || 5; // padrão 5km
      distanciaSql = literal(
        `(6371 * acos(cos(radians(${Number(lat)})) * cos(radians(latitude::float)) *
         cos(radians(longitude::float) - radians(${Number(lng)})) +
         sin(radians(${Number(lat)})) * sin(radians(latitude::float))))`
      );
      where[Op.and] = [
        { latitude:  { [Op.ne]: null } },
        { longitude: { [Op.ne]: null } },
        literal(`(6371 * acos(cos(radians(${Number(lat)})) * cos(radians(latitude::float)) *
          cos(radians(longitude::float) - radians(${Number(lng)})) +
          sin(radians(${Number(lat)})) * sin(radians(latitude::float)))) <= ${raio}`),
      ];
    }
    
      // Ordenar por status prioritário (Urgente > Em Analise > Pendente > Resolvido)
      // depois por votos, depois por data de criação
    let order;
    if (order_by === 'votos') {
      
      order = [
        [sequelize.literal(`CASE 
          WHEN "Status"."nome" = 'Urgente' THEN 1
          WHEN "Status"."nome" = 'Em Analise' THEN 2
          WHEN "Status"."nome" = 'Pendente' THEN 3
          ELSE 4
        END`), 'ASC'],
        ['votos', 'DESC'],
        ['criado_em', 'DESC'],
      ];
    } else {
      order = [['criado_em', 'DESC']];
    }

    const offset = (Number(page) - 1) * Number(limit);
    const { count, rows } = await Ocorrencia.findAndCountAll({
      where, include: includeBase, order,
      limit: Number(limit), offset,
      ...(distanciaSql ? { attributes: { include: [[distanciaSql, 'distancia_km']] } } : {}),
    });

    res.json({ total: count, pagina: Number(page), dados: rows });
  } catch (err) {
    responderErroInterno(res, err);
  }
};

// ── GET /api/ocorrencias/:id ─────────────────────────────────
exports.detalhe = async (req, res) => {
  try {
    const ocorrencia = await Ocorrencia.findOne({
      where: { id: req.params.id, ...NAO_DELETADO },
      include: [
        ...includeBase,
        {
          model: HistoricoStatus, as: 'historico',
          include: [
            { model: Status,  as: 'status' },
            { model: Usuario, as: 'usuario', attributes: ['id', 'nome'] },
          ],
          order: [['criado_em', 'DESC']],
        },
      ],
    });
    if (!ocorrencia) return res.status(404).json({ erro: 'Ocorrência não encontrada.' });
    res.json(ocorrencia);
  } catch (err) {
    responderErroInterno(res, err);
  }
};

// ── POST /api/ocorrencias ────────────────────────────────────
exports.criar = async (req, res) => {
  try {
    const { titulo, descricao, endereco, latitude, longitude, categoria_id, bairro_id, bairro_nome } = req.body;

    if (!titulo?.trim() || !categoria_id)
      return res.status(400).json({ erro: 'Título e categoria são obrigatórios.' });

    if (titulo.trim().length < 5)
      return res.status(400).json({ erro: 'Título deve ter pelo menos 5 caracteres.' });

    if (latitude != null || longitude != null) {
      if (!ficaEmSorocaba(latitude, longitude))
        return res.status(400).json({ erro: 'A localização deve estar dentro de Sorocaba.' });
    }

    // Valida que a categoria existe
    const catExiste = await Categoria.findByPk(categoria_id);
    if (!catExiste) return res.status(400).json({ erro: 'Categoria inválida.' });
    const bairroId = await resolverBairroId(bairro_id, bairro_nome);
    if (bairroId === false) return res.status(400).json({ erro: 'Bairro inválido.' });

    const ocorrencia = await Ocorrencia.create({
      titulo: titulo.trim(),
      descricao: descricao?.trim(),
      endereco:  endereco?.trim(),
      latitude, longitude,
      // data da ocorrência preenchida automaticamente com a data/hora atual
      data_ocorrencia: new Date(),
      categoria_id,
      bairro_id: bairroId,
      usuario_id: req.usuario.id,
      status_id: 1,
    });

    if (req.files?.length) {
      const imgs = req.files.map((f) => ({
        ocorrencia_id: ocorrencia.id,
        url: f.publicUrl,
      }));
      await Imagem.bulkCreate(imgs);
    }

    await HistoricoStatus.create({
      ocorrencia_id: ocorrencia.id,
      status_id: 1,
      usuario_id: req.usuario.id,
      observacao: 'Ocorrência criada.',
    });

    logger.info('Ocorrência criada', { id: ocorrencia.id, usuario_id: req.usuario.id });

    const completa = await Ocorrencia.findByPk(ocorrencia.id, { include: includeBase });
    res.status(201).json(completa);
  } catch (err) {
    responderErroInterno(res, err);
  }
};

// ── PATCH /api/ocorrencias/:id — editar (dono ou admin) ──────
exports.editar = async (req, res) => {
  try {
    const ocorrencia = await Ocorrencia.findOne({
      where: { id: req.params.id, ...NAO_DELETADO },
    });
    if (!ocorrencia) return res.status(404).json({ erro: 'Ocorrência não encontrada.' });

    // Autorização: apenas o dono ou o administrador do sistema pode editar
    if (ocorrencia.usuario_id !== req.usuario.id && req.usuario.papel !== 'super_admin')
      return res.status(403).json({ erro: 'Sem permissão para editar esta ocorrência.' });

    // Admin pode alterar tudo; cidadão não pode alterar status
    const { titulo, descricao, endereco, latitude, longitude, categoria_id, bairro_id } = req.body;

    if (latitude != null || longitude != null) {
      const novaLatitude = latitude ?? ocorrencia.latitude;
      const novaLongitude = longitude ?? ocorrencia.longitude;
      if (!ficaEmSorocaba(novaLatitude, novaLongitude))
        return res.status(400).json({ erro: 'A localização deve estar dentro de Sorocaba.' });
    }

    const updates = {};
    if (titulo?.trim())   updates.titulo      = titulo.trim();
    if (descricao != null) updates.descricao  = descricao.trim();
    if (endereco != null)  updates.endereco   = endereco.trim();
    if (latitude)          updates.latitude   = latitude;
    if (longitude)         updates.longitude  = longitude;
    if (categoria_id)      updates.categoria_id = categoria_id;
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

    if (!Object.keys(updates).length)
      return res.status(400).json({ erro: 'Nenhum campo para atualizar.' });

    await ocorrencia.update(updates);
    logger.info('Ocorrência editada', { id: ocorrencia.id, editor: req.usuario.id });

    const atualizada = await Ocorrencia.findByPk(ocorrencia.id, { include: includeBase });
    res.json(atualizada);
  } catch (err) {
    responderErroInterno(res, err);
  }
};

// ── DELETE /api/ocorrencias/:id — soft delete ────────────────
exports.deletar = async (req, res) => {
  try {
    const ocorrencia = await Ocorrencia.findOne({
      where: { id: req.params.id, ...NAO_DELETADO },
    });
    if (!ocorrencia) return res.status(404).json({ erro: 'Ocorrência não encontrada.' });

    // Autorização: apenas o dono ou o administrador do sistema pode excluir
    if (ocorrencia.usuario_id !== req.usuario.id && req.usuario.papel !== 'super_admin')
      return res.status(403).json({ erro: 'Sem permissão para excluir esta ocorrência.' });

    // Soft delete: marca deletado_em, NÃO remove do banco
    await ocorrencia.update({ deletado_em: new Date() });

    logger.info('Ocorrência deletada (soft)', { id: ocorrencia.id, executor: req.usuario.id });
    res.json({ mensagem: 'Ocorrência removida com sucesso.' });
  } catch (err) {
    responderErroInterno(res, err);
  }
};

// ── POST /api/ocorrencias/:id/votar — voto único ─────────────
exports.votar = async (req, res) => {
  try {
    const ocorrencia = await Ocorrencia.findOne({
      where: { id: req.params.id, ...NAO_DELETADO },
    });
    if (!ocorrencia) return res.status(404).json({ erro: 'Ocorrência não encontrada.' });

    // Verifica se já votou
    const jaVotou = await Voto.findOne({
      where: { usuario_id: req.usuario.id, ocorrencia_id: ocorrencia.id },
    });
    if (jaVotou) return res.status(409).json({ erro: 'Você já apoiou esta ocorrência.' });

    // Cria voto e incrementa contador atomicamente
    await Voto.create({ usuario_id: req.usuario.id, ocorrencia_id: ocorrencia.id });
    await ocorrencia.increment('votos');

    res.json({ votos: ocorrencia.votos, ja_votou: true });
  } catch (err) {
    responderErroInterno(res, err);
  }
};

// ── POST /api/ocorrencias/:id/favoritar ─────────────────────
exports.favoritar = async (req, res) => {
  try {
    const { id } = req.params;

    const existente = await Favorito.findOne({
      where: { usuario_id: req.usuario.id, ocorrencia_id: id },
    });

    if (existente) {
      // Toggle: remove o favorito
      await existente.destroy();
      return res.json({ favoritado: false });
    }

    await Favorito.create({ usuario_id: req.usuario.id, ocorrencia_id: id });
    res.json({ favoritado: true });
  } catch (err) {
    responderErroInterno(res, err);
  }
};

// ── GET /api/ocorrencias/favoritos ──────────────────────────
exports.favoritos = async (req, res) => {
  try {
    // Carrega apenas os ids dos favoritos na ordem desejada
    const favs = await Favorito.findAll({
      where: { usuario_id: req.usuario.id },
      attributes: ['ocorrencia_id', 'criado_em'],
      order: [['criado_em', 'DESC']],
    });

    const ids = favs.map(f => f.ocorrencia_id);
    if (!ids.length) return res.json([]);

    // Busca ocorrências correspondentes (mantendo o filtro de não-deletado)
    const ocorrencias = await Ocorrencia.findAll({
      where: { id: ids, ...NAO_DELETADO },
      include: includeBase,
    });

    // Reordena ocorrências para seguir a ordem dos favoritos (criado_em DESC)
    const ocorrenciasOrdenadas = ids.map(id => ocorrencias.find(o => o.id === id)).filter(Boolean);
    res.json(ocorrenciasOrdenadas);
  } catch (err) {
    responderErroInterno(res, err);
  }
};

// ── GET /api/ocorrencias/minhas ──────────────────────────────
exports.minhas = async (req, res) => {
  try {
    const ocorrencias = await Ocorrencia.findAll({
      where: { usuario_id: req.usuario.id, ...NAO_DELETADO },
      include: includeBase,
      order: [['criado_em', 'DESC']],
    });
    res.json(ocorrencias);
  } catch (err) {
    responderErroInterno(res, err);
  }
};



// ── GET /api/ocorrencias/stats — público ─────────────────────
exports.statsPublicas = async (_req, res) => {
  try {
    const total      = await Ocorrencia.count({ where: NAO_DELETADO });
    const pendentes  = await Ocorrencia.count({ where: { status_id: 1, ...NAO_DELETADO } });
    const urgentes   = await Ocorrencia.count({ where: { status_id: 2, ...NAO_DELETADO } });
    const resolvidos = await Ocorrencia.count({ where: { status_id: 4, ...NAO_DELETADO } });
    res.json({ total, pendentes, urgentes, resolvidos });
  } catch (err) {
    responderErroInterno(res, err);
  }
};

// ── GET /api/ocorrencias/:id/favorito-status ─────────────────
exports.favoritoStatus = async (req, res) => {
  try {
    if (!req.usuario) return res.json({ favoritado: false });
    const favorito = await Favorito.findOne({
      where: { usuario_id: req.usuario.id, ocorrencia_id: req.params.id },
    });
    res.json({ favoritado: !!favorito });
  } catch (err) {
    responderErroInterno(res, err);
  }
};

// ── GET /api/ocorrencias/:id/voto-status ────────────────────
// Retorna se o usuário logado já votou nessa ocorrência
exports.votoStatus = async (req, res) => {
  try {
    if (!req.usuario) return res.json({ ja_votou: false });
    const voto = await Voto.findOne({
      where: { usuario_id: req.usuario.id, ocorrencia_id: req.params.id },
    });
    res.json({ ja_votou: !!voto });
  } catch (err) {
    responderErroInterno(res, err);
  }
};
