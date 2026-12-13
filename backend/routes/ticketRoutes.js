const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const t = require('../controllers/ticketController');
const { addComment } = require('../controllers/commentController');

router.use(authenticate);

router.get('/', t.listTickets);
router.post('/', t.createTicket);
router.get('/stats', t.ticketStats);
router.get('/:id', t.getTicket);
router.patch('/:id', t.updateTicket);
router.patch('/:id/assign', t.assignTicket);
router.post('/:id/comments', addComment);
router.post('/:id/feedback', t.submitFeedback);
router.post('/:id/reopen', t.reopenTicket);
router.post('/:id/attachments', upload.array('files', 5), t.uploadAttachments);
router.get('/:id/attachments/:attachmentId', t.downloadAttachment);

module.exports = router;
