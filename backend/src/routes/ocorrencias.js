const router   = require('express').Router();
const ctrl     = require('../controllers/ocorrenciaController');
const adminCtrl = require('../controllers/adminController');
const auth     = require('../middlewares/auth');
const authOpt  = require('../middlewares/authOpcional');
const { upload, processarImagens } = require('../middlewares/upload');
const { criarOcorrencia: criarLimit, upload: uploadLimit } = require('../middlewares/rateLimits');

// Rotas estáticas (antes de /:id)
router.get('/stats',        ctrl.statsPublicas);
router.get('/dashboard-publico', ctrl.dashboardPublico);
router.get('/categorias',   adminCtrl.listarCategorias);
router.get('/bairros',      adminCtrl.listarBairros);
router.get('/minhas',       auth, ctrl.minhas);
router.get('/favoritos',    auth, ctrl.favoritos);

// Rotas gerais
router.get('/',    ctrl.listar);
router.post('/',   auth, criarLimit, upload.array('imagens', 5), processarImagens, ctrl.criar);

// Rotas com :id
router.get('/:id',              authOpt, ctrl.detalhe);
router.patch('/:id',            auth,    ctrl.editar);
router.delete('/:id',           auth,    ctrl.deletar);
router.post('/:id/votar',       auth,    ctrl.votar);
router.post('/:id/favoritar',   auth,    ctrl.favoritar);
router.get('/:id/favorito-status', authOpt, ctrl.favoritoStatus);
router.get('/:id/voto-status',  authOpt, ctrl.votoStatus);

module.exports = router;
