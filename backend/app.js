const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { notFound, errorHandler } = require('./middleware/error');

function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.clientUrl.split(',').map((s) => s.trim()) }));
  app.use(express.json({ limit: '100kb' }));
  if (env.nodeEnv === 'development') app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

  const { categoryRoutes, departmentRoutes } = require('./routes/lookupRoutes');
  app.use('/api/auth', require('./routes/authRoutes'));
  app.use('/api/users', require('./routes/userRoutes'));
  app.use('/api/categories', categoryRoutes);
  app.use('/api/departments', departmentRoutes);
  app.use('/api/tickets', require('./routes/ticketRoutes'));
  app.use('/api/notifications', require('./routes/notificationRoutes'));
  app.use('/api/reports', require('./routes/reportRoutes'));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
