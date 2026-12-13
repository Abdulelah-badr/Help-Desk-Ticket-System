const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const c = require('../controllers/notificationController');

router.use(authenticate);
router.get('/', c.listNotifications);
router.patch('/read-all', c.markAllRead);
router.patch('/:id/read', c.markRead);

module.exports = router;
