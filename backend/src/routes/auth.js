const router = require('express').Router();
const ctrl   = require('../controllers/authController');
const auth   = require('../middlewares/auth');
const {
  login:    loginLimit,
  registro: registroLimit,
} = require('../middlewares/rateLimits');

router.post('/registro',              registroLimit, ctrl.registro);
router.post('/login',                 loginLimit,    ctrl.login);
router.post('/google',                loginLimit,    ctrl.loginGoogle);
router.get('/perfil',                 auth,          ctrl.perfil);
router.patch('/perfil',               auth,          ctrl.atualizarPerfil);

module.exports = router;
