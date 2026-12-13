require('dotenv').config({ quiet: true });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smart-it-helpdesk',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  get allowSelfRegister() {
    return process.env.ALLOW_SELF_REGISTER === 'true';
  },
};

if (!env.jwtSecret && env.nodeEnv === 'production') {
  throw new Error('JWT_SECRET must be set in production');
}
if (!env.jwtSecret) env.jwtSecret = 'dev-only-secret-change-me';

module.exports = env;
