const router = require('express').Router();
const ctrl   = require('../controllers/authController');
const auth   = require('../middlewares/auth');
const {
  login:    loginLimit,
  registro: registroLimit,
  email:    emailLimit,
} = require('../middlewares/rateLimits');

router.post('/registro',              registroLimit, ctrl.registro);
router.post('/verificar-email',       ctrl.verificarEmail);
router.post('/reenviar-verificacao',  emailLimit,    ctrl.reenviarVerificacao);
router.post('/login',                 loginLimit,    ctrl.login);
router.post('/google',                loginLimit,    ctrl.loginGoogle);
router.post('/esqueci-senha',         emailLimit,    ctrl.esqueciSenha);
router.post('/redefinir-senha',       ctrl.redefinirSenha);
router.get('/perfil',                 auth,          ctrl.perfil);
router.patch('/perfil',               auth,          ctrl.atualizarPerfil);

module.exports = router;
