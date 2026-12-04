import { createApp } from './app';
import { env } from './config/env';
import { ensureFtsTables } from './lib/fts';
import { prisma } from './lib/prisma';

async function start() {
  await prisma.$connect();
  await ensureFtsTables();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`WebMemory API running on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start WebMemory backend:', err);
  process.exit(1);
});
