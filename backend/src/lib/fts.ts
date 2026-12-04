import { prisma } from './prisma';

let ftsReady = false;

export async function ensureFtsTables(): Promise<void> {
  if (ftsReady) return;
  await prisma.$executeRawUnsafe(`
    CREATE VIRTUAL TABLE IF NOT EXISTS resource_fts USING fts5(
      resourceId UNINDEXED,
      userId UNINDEXED,
      title,
      url,
      domain,
      description,
      personalNotes,
      keyTakeaways,
      category,
      collectionName,
      tagsText,
      tokenize='porter unicode61'
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE VIRTUAL TABLE IF NOT EXISTS note_fts USING fts5(
      noteId UNINDEXED,
      userId UNINDEXED,
      title,
      content,
      keyPoints,
      tags,
      tokenize='porter unicode61'
    );
  `);
  ftsReady = true;
}

export async function syncResourceFts(resourceId: string): Promise<void> {
  await ensureFtsTables();
  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
    include: {
      collection: { select: { name: true } },
      tags: { include: { tag: { select: { name: true } } } },
    },
  });

  await prisma.$executeRawUnsafe(`DELETE FROM resource_fts WHERE resourceId = ?`, resourceId);
  if (!resource) return;

  const tagsText = resource.tags.map((rt) => rt.tag.name).join(' ');
  await prisma.$executeRawUnsafe(
    `INSERT INTO resource_fts (resourceId, userId, title, url, domain, description, personalNotes, keyTakeaways, category, collectionName, tagsText)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    resource.id,
    resource.userId,
    resource.title,
    resource.url,
    resource.domain,
    resource.description,
    resource.personalNotes,
    resource.keyTakeaways,
    resource.category,
    resource.collection?.name || '',
    tagsText
  );
}

export async function removeResourceFts(resourceId: string): Promise<void> {
  await ensureFtsTables();
  await prisma.$executeRawUnsafe(`DELETE FROM resource_fts WHERE resourceId = ?`, resourceId);
}

export async function syncNoteFts(noteId: string): Promise<void> {
  await ensureFtsTables();
  const note = await prisma.note.findUnique({ where: { id: noteId } });
  await prisma.$executeRawUnsafe(`DELETE FROM note_fts WHERE noteId = ?`, noteId);
  if (!note) return;

  await prisma.$executeRawUnsafe(
    `INSERT INTO note_fts (noteId, userId, title, content, keyPoints, tags)
     VALUES (?, ?, ?, ?, ?, ?)`,
    note.id,
    note.userId,
    note.title,
    note.content,
    note.keyPoints,
    note.tags
  );
}

export async function removeNoteFts(noteId: string): Promise<void> {
  await ensureFtsTables();
  await prisma.$executeRawUnsafe(`DELETE FROM note_fts WHERE noteId = ?`, noteId);
}

export async function rebuildAllFts(): Promise<{ resources: number; notes: number }> {
  await ensureFtsTables();
  await prisma.$executeRawUnsafe(`DELETE FROM resource_fts`);
  await prisma.$executeRawUnsafe(`DELETE FROM note_fts`);

  const resources = await prisma.resource.findMany({
    include: {
      collection: { select: { name: true } },
      tags: { include: { tag: { select: { name: true } } } },
    },
  });

  for (const r of resources) {
    const tagsText = r.tags.map((rt) => rt.tag.name).join(' ');
    await prisma.$executeRawUnsafe(
      `INSERT INTO resource_fts (resourceId, userId, title, url, domain, description, personalNotes, keyTakeaways, category, collectionName, tagsText)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      r.id,
      r.userId,
      r.title,
      r.url,
      r.domain,
      r.description,
      r.personalNotes,
      r.keyTakeaways,
      r.category,
      r.collection?.name || '',
      tagsText
    );
  }

  const notes = await prisma.note.findMany();
  for (const n of notes) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO note_fts (noteId, userId, title, content, keyPoints, tags)
       VALUES (?, ?, ?, ?, ?, ?)`,
      n.id,
      n.userId,
      n.title,
      n.content,
      n.keyPoints,
      n.tags
    );
  }

  return { resources: resources.length, notes: notes.length };
}

/**
 * Safely convert user input into a safe SQLite FTS5 MATCH expression.
 * Strips FTS5 syntax operators and wraps each token as a prefix query.
 */
export function buildFtsQuery(raw: string): string {
  const tokens = raw
    .replace(/["'()*^:+\-<>~{}[\]\\]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 1)
    .slice(0, 12);

  if (tokens.length === 0) return '';
  return tokens.map((t) => `"${t}"*`).join(' ');
}

export async function searchResourceIdsFts(userId: string, rawQuery: string, limit = 100): Promise<string[]> {
  await ensureFtsTables();
  const matchExpr = buildFtsQuery(rawQuery);
  if (!matchExpr) return [];

  const rows = await prisma.$queryRawUnsafe<{ resourceId: string }[]>(
    `SELECT resourceId, bm25(resource_fts) AS rank
     FROM resource_fts
     WHERE resource_fts MATCH ? AND userId = ?
     ORDER BY rank
     LIMIT ?`,
    matchExpr,
    userId,
    limit
  );
  return rows.map((r) => r.resourceId);
}

export async function searchNoteIdsFts(userId: string, rawQuery: string, limit = 50): Promise<string[]> {
  await ensureFtsTables();
  const matchExpr = buildFtsQuery(rawQuery);
  if (!matchExpr) return [];

  const rows = await prisma.$queryRawUnsafe<{ noteId: string }[]>(
    `SELECT noteId, bm25(note_fts) AS rank
     FROM note_fts
     WHERE note_fts MATCH ? AND userId = ?
     ORDER BY rank
     LIMIT ?`,
    matchExpr,
    userId,
    limit
  );
  return rows.map((r) => r.noteId);
}
