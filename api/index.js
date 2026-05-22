import { createServer } from 'http';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import app from './app.js';
import { initSocket } from './socket.js';

dotenv.config();

const PORT = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === 'production';

if (!process.env.JWT_SECRET && !isProduction) {
  process.env.JWT_SECRET = 'local-dev-jwt-secret-change-me';
  console.warn('[Startup] JWT_SECRET not set, using a local development fallback.');
}

async function resolveMongoUri() {
  const configuredUri = process.env.MONGO?.trim();
  if (configuredUri) {
    return { uri: configuredUri, source: 'environment' };
  }

  if (isProduction) {
    console.error('\n[Startup Error] Missing MONGO in the root .env file.');
    console.error('Create .env in the project root and set:');
    console.error('MONGO=mongodb+srv://<user>:<password>@<cluster>/<database>?retryWrites=true&w=majority');
    console.error('JWT_SECRET=<64-byte-random-secret>');
    console.error('CLIENT_URL=http://localhost:5173\n');
    process.exit(1);
  }

  console.warn('[Startup] MONGO not set, starting an in-memory MongoDB for local development.');
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  const memoryServer = await MongoMemoryServer.create();

  const shutdown = async () => {
    await memoryServer.stop();
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  process.once('exit', shutdown);

  return { uri: memoryServer.getUri(), source: 'memory' };
}

// Wrap Express in a native HTTP server so Socket.IO shares the same port
const httpServer = createServer(app);
initSocket(httpServer);

resolveMongoUri()
  .then(({ uri, source }) => mongoose.connect(uri).then(() => source))
  .then((source) => {
    console.log('Connected to MongoDB');
    if (source === 'memory') {
      console.log('[Startup] Using in-memory MongoDB. Data will reset when the server stops.');
    }
    httpServer.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('DB Connection Error:', err);
    process.exit(1);
  });
