const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const c = require('../controllers/userController');

router.use(authenticate);
router.get('/agents', requireRole('agent', 'admin'), c.listAgents);
router.get('/', requireRole('admin'), c.listUsers);
router.post('/', requireRole('admin'), c.createUser);
router.patch('/:id', requireRole('admin'), c.updateUser);

module.exports = router;
