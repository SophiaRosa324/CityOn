const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Status = sequelize.define('Status', {
  id:   { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nome: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  cor:  { type: DataTypes.STRING(20), defaultValue: '#6B7280' },
}, { tableName: 'Status', timestamps: false });

const Categoria = sequelize.define('Categoria', {
  id:    { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nome:  { type: DataTypes.STRING(100), allowNull: false, unique: true },
  icone: { type: DataTypes.STRING(50), defaultValue: '' },
}, { tableName: 'Categorias', timestamps: false });

const Bairro = sequelize.define('Bairro', {
  id:     { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nome:   { type: DataTypes.STRING(100), allowNull: false },
  cidade: { type: DataTypes.STRING(100), defaultValue: 'Sao Paulo' },
  estado: { type: DataTypes.CHAR(2), defaultValue: 'SP' },
}, { tableName: 'Bairros', timestamps: false });

const Usuario = sequelize.define('Usuario', {
  id:                    { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nome:                  { type: DataTypes.STRING(150), allowNull: false },
  email:                 { type: DataTypes.STRING(191), allowNull: false, unique: true },
  senha_hash:            { type: DataTypes.STRING(255), allowNull: false },
  papel:                 { type: DataTypes.STRING(20), defaultValue: 'cidadao',
                           validate: { isIn: [['cidadao', 'admin', 'super_admin']] } },
  avatar_url:            { type: DataTypes.STRING(500) },
  ultimo_acesso:         { type: DataTypes.DATE },
  ultimo_ip:             { type: DataTypes.STRING(45) },
  // Verificacao de e-mail
  email_verificado:      { type: DataTypes.BOOLEAN, defaultValue: false },
  token_verificacao:     { type: DataTypes.STRING(200) },
  token_verificacao_exp: { type: DataTypes.DATE },
  // Reset de senha
  token_reset_senha:     { type: DataTypes.STRING(200) },
  token_reset_exp:       { type: DataTypes.DATE },
}, {
  tableName: 'Usuarios',
  createdAt: 'criado_em',
  updatedAt: 'atualizado_em',
});

const Ocorrencia = sequelize.define('Ocorrencia', {
  id:              { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  titulo:          { type: DataTypes.STRING(200), allowNull: false },
  descricao:       { type: DataTypes.TEXT },
  endereco:        { type: DataTypes.STRING(300) },
  latitude:        { type: DataTypes.DECIMAL(10, 7) },
  longitude:       { type: DataTypes.DECIMAL(10, 7) },
  // Data da ocorrência (preenchida automaticamente no momento da criação)
  data_ocorrencia: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  usuario_id:      { type: DataTypes.INTEGER, allowNull: false },
  categoria_id:    { type: DataTypes.INTEGER, allowNull: false },
  status_id:       { type: DataTypes.INTEGER, defaultValue: 1 },
  bairro_id:       { type: DataTypes.INTEGER },
  votos:           { type: DataTypes.INTEGER, defaultValue: 0 },
  deletado_em:     { type: DataTypes.DATE, defaultValue: null },
}, {
  tableName: 'Ocorrencias',
  createdAt: 'criado_em',
  updatedAt: 'atualizado_em',
});

const Imagem = sequelize.define('Imagem', {
  id:            { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  ocorrencia_id: { type: DataTypes.INTEGER, allowNull: false },
  url:           { type: DataTypes.STRING(500), allowNull: false },
}, { tableName: 'Imagens', createdAt: 'criado_em', updatedAt: false });

const HistoricoStatus = sequelize.define('HistoricoStatus', {
  id:            { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  ocorrencia_id: { type: DataTypes.INTEGER, allowNull: false },
  status_id:     { type: DataTypes.INTEGER, allowNull: false },
  usuario_id:    { type: DataTypes.INTEGER, allowNull: false },
  observacao:    { type: DataTypes.TEXT },
}, { tableName: 'HistoricoStatus', createdAt: 'criado_em', updatedAt: false });

const Voto = sequelize.define('Voto', {
  id:            { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  usuario_id:    { type: DataTypes.INTEGER, allowNull: false },
  ocorrencia_id: { type: DataTypes.INTEGER, allowNull: false },
}, {
  tableName: 'Votos',
  createdAt: 'criado_em',
  updatedAt: false,
  indexes: [{ unique: true, fields: ['usuario_id', 'ocorrencia_id'] }],
});

const Favorito = sequelize.define('Favorito', {
  id:            { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  usuario_id:    { type: DataTypes.INTEGER, allowNull: false },
  ocorrencia_id: { type: DataTypes.INTEGER, allowNull: false },
}, {
  tableName: 'Favoritos',
  createdAt: 'criado_em',
  updatedAt: false,
  indexes: [{ unique: true, fields: ['usuario_id', 'ocorrencia_id'] }],
});

const AuditoriaLogin = sequelize.define('AuditoriaLogin', {
  id:         { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  usuario_id: { type: DataTypes.INTEGER },
  email:      { type: DataTypes.STRING(191) },
  ip:         { type: DataTypes.STRING(45) },
  user_agent: { type: DataTypes.TEXT },
  sucesso:    { type: DataTypes.BOOLEAN, allowNull: false },
}, { tableName: 'AuditoriaLogin', createdAt: 'criado_em', updatedAt: false });

const ChamadoExclusao = sequelize.define('ChamadoExclusao', {
  id:            { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  ocorrencia_id: { type: DataTypes.INTEGER, allowNull: false },
  usuario_id:    { type: DataTypes.INTEGER, allowNull: false },
  motivo:        { type: DataTypes.TEXT, allowNull: false },
  status:        { type: DataTypes.STRING(20), defaultValue: 'aberto',
                   validate: { isIn: [['aberto', 'aprovado', 'rejeitado']] } },
}, { tableName: 'ChamadosExclusao', createdAt: 'criado_em', updatedAt: false });

// Associations
Ocorrencia.belongsTo(Usuario,   { foreignKey: 'usuario_id',   as: 'usuario' });
Ocorrencia.belongsTo(Categoria, { foreignKey: 'categoria_id', as: 'categoria' });
Ocorrencia.belongsTo(Status,    { foreignKey: 'status_id',    as: 'status' });
Ocorrencia.belongsTo(Bairro,    { foreignKey: 'bairro_id',    as: 'bairro' });
Ocorrencia.hasMany(Imagem,          { foreignKey: 'ocorrencia_id', as: 'imagens' });
Ocorrencia.hasMany(HistoricoStatus, { foreignKey: 'ocorrencia_id', as: 'historico' });
Ocorrencia.hasMany(Voto,            { foreignKey: 'ocorrencia_id', as: 'votos_rel' });
Ocorrencia.hasMany(Favorito,        { foreignKey: 'ocorrencia_id', as: 'favoritos_rel' });
Ocorrencia.hasMany(ChamadoExclusao, { foreignKey: 'ocorrencia_id', as: 'chamados_exclusao' });

Usuario.hasMany(Ocorrencia, { foreignKey: 'usuario_id', as: 'ocorrencias' });
Usuario.hasMany(Voto,       { foreignKey: 'usuario_id', as: 'votos' });
Usuario.hasMany(Favorito,   { foreignKey: 'usuario_id', as: 'favoritos' });
Usuario.hasMany(ChamadoExclusao, { foreignKey: 'usuario_id', as: 'chamados_exclusao' });

Voto.belongsTo(Usuario,    { foreignKey: 'usuario_id' });
Voto.belongsTo(Ocorrencia, { foreignKey: 'ocorrencia_id' });

Favorito.belongsTo(Usuario,    { foreignKey: 'usuario_id' });
Favorito.belongsTo(Ocorrencia, { foreignKey: 'ocorrencia_id' });

HistoricoStatus.belongsTo(Status,  { foreignKey: 'status_id',  as: 'status' });
HistoricoStatus.belongsTo(Usuario, { foreignKey: 'usuario_id', as: 'usuario' });
ChamadoExclusao.belongsTo(Ocorrencia, { foreignKey: 'ocorrencia_id', as: 'ocorrencia' });
ChamadoExclusao.belongsTo(Usuario, { foreignKey: 'usuario_id', as: 'usuario' });

module.exports = {
  sequelize,
  Usuario, Ocorrencia, Categoria, Status, Bairro,
  Imagem, HistoricoStatus, Voto, Favorito, AuditoriaLogin, ChamadoExclusao,
};
