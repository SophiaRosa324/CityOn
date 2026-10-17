const router = require('express').Router();
const controller = require('../controllers/librasController');

router.get('/translate', controller.traduzir);
router.post('/video', controller.gerarVideo);
router.get('/video/status/:id', controller.estadoVideo);
router.get('/video/:id', controller.baixarVideo);

module.exports = router;
