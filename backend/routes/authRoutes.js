const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { login, register, me } = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');

// Slow down password guessing: 20 failed attempts per IP per 15 minutes.
// Successful logins don't count, so a whole office behind one IP is fine.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { message: 'Too many login attempts. Try again in a few minutes.' },
});

router.post('/login', loginLimiter, login);
router.post('/register', loginLimiter, register);
router.get('/me', authenticate, me);

module.exports = router;
