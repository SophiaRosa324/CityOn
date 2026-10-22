const router = require('express').Router();
const ctrl   = require('../controllers/adminController');
const auth   = require('../middlewares/auth');
const admin  = require('../middlewares/admin');

router.use(auth, admin);

router.get('/dashboard',                      ctrl.dashboard);
router.get('/stats',                          ctrl.stats);
router.get('/graficos',                       ctrl.graficos);

// Ocorrências
router.get('/ocorrencias',                    ctrl.listar);
router.post('/ocorrencias/:id/chamado-exclusao', ctrl.abrirChamadoExclusao);
router.get('/chamados-exclusao',              ctrl.listarChamadosExclusao);
router.patch('/chamados-exclusao/:id/status', ctrl.atualizarStatusChamadoExclusao);
router.patch('/ocorrencias/:id/status',       ctrl.atualizarStatus);
router.patch('/ocorrencias/:id',              ctrl.editarOcorrencia);
router.delete('/ocorrencias/:id',             ctrl.deletarOcorrencia);

// Usuários
router.get('/usuarios',                       ctrl.listarUsuarios);
router.patch('/usuarios/:id/papel',           ctrl.alterarPapel);

// Auditoria
router.get('/auditoria-login',                ctrl.auditoriaLogin);

// Lookups
router.get('/categorias',                     ctrl.listarCategorias);
router.get('/status',                         ctrl.listarStatus);
router.get('/bairros',                        ctrl.listarBairros);

module.exports = router;
