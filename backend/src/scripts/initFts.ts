import { rebuildAllFts } from '../lib/fts';
import { prisma } from '../lib/prisma';

async function main() {
  const counts = await rebuildAllFts();
  console.log(`FTS5 initialized and indexed ${counts.resources} resources and ${counts.notes} notes.`);
}

main()
  .catch((err) => {
    console.error('Failed to initialize FTS5:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
