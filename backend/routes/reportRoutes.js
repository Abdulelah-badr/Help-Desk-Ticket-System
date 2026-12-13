const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { getReports } = require('../controllers/reportController');

router.get('/', authenticate, requireRole('admin'), getReports);

module.exports = router;
