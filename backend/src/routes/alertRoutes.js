const express = require('express');
const router = express.Router();
const alertController = require('../controllers/alertController');
const { authMiddleware } = require('../middlewares/auth');

router.use(authMiddleware);

router.get('/', alertController.getAlerts);
router.put('/:id/read', alertController.markRead);
router.post('/read-all', alertController.markAllRead);

module.exports = router;
