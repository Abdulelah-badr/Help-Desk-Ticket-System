const env = require('./config/env');
const connectDB = require('./config/db');
const createApp = require('./app');

async function start() {
  await connectDB(env.mongoUri);
  const app = createApp();
  app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`API running on http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
