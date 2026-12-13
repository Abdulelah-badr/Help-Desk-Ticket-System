/* eslint-disable no-console */
// Starts a local MongoDB for development, so you don't have to install MongoDB.
// Usage: npm run db   (keep it running, then use `npm run seed` and `npm run dev` in another terminal)
// Data is kept in backend/.mongo-data, so it survives restarts.
const fs = require('fs');
const path = require('path');
const { MongoMemoryServer } = require('mongodb-memory-server');

const port = Number(process.env.MONGO_PORT) || 27017;
const dbPath = path.join(__dirname, '..', '.mongo-data');

async function main() {
  fs.mkdirSync(dbPath, { recursive: true });
  const server = await MongoMemoryServer.create({ instance: { port, dbPath, storageEngine: 'wiredTiger' } });
  console.log(`Local MongoDB is running at ${server.getUri()}`);
  console.log('Use MONGO_URI=mongodb://127.0.0.1:%d/smart-it-helpdesk in backend/.env. Press Ctrl+C to stop.', port);

  const stop = async () => {
    await server.stop({ doCleanup: false }); // keep the data folder
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch((err) => {
  console.error('Could not start local MongoDB:', err.message);
  process.exit(1);
});
