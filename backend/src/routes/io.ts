import { Router } from 'express';
import * as cheerio from 'cheerio';
import { parse as parseCsv } from 'csv-parse/sync';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AppError, asyncHandler } from '../lib/errors';
import { requireAuth, type AuthRequest } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { fallbackFavicon, inferResourceTypeAndCategory, normalizeUrl } from '../lib/url';
import { rebuildAllFts } from '../lib/fts';
import { logActivity } from '../lib/activity';

const router = Router();
router.use(requireAuth);

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  // Prevent CSV formula injection
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

interface ParsedImportItem {
  url: string;
  title: string;
  description?: string;
  category?: string;
  resourceType?: string;
  tags?: string[];
  personalNotes?: string;
  collectionName?: string;
  importance?: number;
}

async function importResourcesBatch(userId: string, items: ParsedImportItem[]) {
  let imported = 0;
  let duplicates = 0;
  let failed = 0;
  const warnings: string[] = [];

  const existingResources = await prisma.resource.findMany({
    where: { userId },
    select: { normalizedUrl: true },
  });
  const seenUrls = new Set(existingResources.map((r) => r.normalizedUrl));

  const collectionCache = new Map<string, string>();
  const existingCollections = await prisma.collection.findMany({
    where: { userId },
    select: { id: true, name: true },
  });
  for (const c of existingCollections) {
    collectionCache.set(c.name.toLowerCase(), c.id);
  }

  for (const item of items.slice(0, 500)) {
    try {
      const { url, normalizedUrl, domain } = normalizeUrl(item.url);
      if (seenUrls.has(normalizedUrl)) {
        duplicates += 1;
        if (warnings.length < 25) warnings.push(`Skipped duplicate: ${url}`);
        continue;
      }

      let collectionId: string | null = null;
      if (item.collectionName?.trim()) {
        const key = item.collectionName.trim().toLowerCase();
        if (collectionCache.has(key)) {
          collectionId = collectionCache.get(key)!;
        } else {
          const createdCol = await prisma.collection.create({
            data: {
              userId,
              name: item.collectionName.trim().slice(0, 60),
              description: 'Created during import',
              icon: 'Folder',
              color: '#6366f1',
            },
          });
          collectionCache.set(key, createdCol.id);
          collectionId = createdCol.id;
        }
      }

      const title = (item.title || domain).trim().slice(0, 240);
      const description = (item.description || '').trim().slice(0, 1000);
      const inferred = inferResourceTypeAndCategory(url, domain, title, description);

      const tagIds: string[] = [];
      for (const rawTag of item.tags || []) {
        const tName = rawTag.trim().toLowerCase().slice(0, 40);
        if (!tName) continue;
        const tag = await prisma.tag.upsert({
          where: { userId_name: { userId, name: tName } },
          create: { userId, name: tName, color: '#6366f1' },
          update: {},
          select: { id: true },
        });
        tagIds.push(tag.id);
      }

      const validTypes = new Set(['website', 'article', 'video', 'documentation', 'research', 'learning', 'reference']);
      const resourceType = item.resourceType && validTypes.has(item.resourceType.toLowerCase())
        ? item.resourceType.toLowerCase()
        : inferred.suggestedType;

      const importance = item.importance && item.importance >= 1 && item.importance <= 5 ? item.importance : 3;

      await prisma.resource.create({
        data: {
          userId,
          collectionId,
          url,
          normalizedUrl,
          title,
          domain,
          description,
          favicon: fallbackFavicon(domain),
          resourceType,
          category: (item.category || inferred.suggestedCategory).trim().slice(0, 60),
          personalNotes: (item.personalNotes || '').trim().slice(0, 20000),
          importance,
          tags: { create: tagIds.map((tagId) => ({ tagId })) },
        },
      });

      seenUrls.add(normalizedUrl);
      imported += 1;
    } catch {
      failed += 1;
      if (warnings.length < 25) warnings.push(`Invalid URL skipped: ${String(item.url).slice(0, 80)}`);
    }
  }

  await rebuildAllFts();
  await logActivity({
    userId,
    type: 'import_completed',
    entityType: 'system',
    title: `Imported ${imported} resources`,
    details: `${duplicates} duplicates skipped, ${failed} invalid`,
  });

  return { imported, duplicates, failed, totalProcessed: Math.min(items.length, 500), warnings };
}

// POST /api/io/import/bookmarks — Parse Chrome/Firefox/Edge HTML bookmarks export
router.post(
  '/import/bookmarks',
  validateBody(z.object({ html: z.string().min(1, 'Bookmark HTML content is required').max(5_000_000) })),
  asyncHandler(async (req: AuthRequest, res) => {
    // Load safely with cheerio (never executes scripts!)
    const $ = cheerio.load(req.body.html);
    const items: ParsedImportItem[] = [];

    $('a[href]').each((_idx, el) => {
      const href = $(el).attr('href')?.trim() || '';
      if (!href.startsWith('http://') && !href.startsWith('https://')) return;
      const title = $(el).text().trim() || href;

      // Attempt to infer enclosing folder name
      let folderName = '';
      const dlParent = $(el).closest('dl');
      if (dlParent.length) {
        const heading = dlParent.prev('h3').text().trim();
        if (heading && !['bookmarks bar', 'bookmarks menu', 'other bookmarks', 'bookmarks'].includes(heading.toLowerCase())) {
          folderName = heading;
        }
      }

      items.push({
        url: href,
        title,
        collectionName: folderName || undefined,
      });
    });

    if (items.length === 0) {
      throw new AppError('No valid HTTP/HTTPS bookmarks found in the uploaded HTML file.', 400, 'EMPTY_IMPORT');
    }

    const result = await importResourcesBatch(req.user!.id, items);
    res.json(result);
  })
);

// POST /api/io/import/csv
router.post(
  '/import/csv',
  validateBody(z.object({ csv: z.string().min(1, 'CSV content is required').max(5_000_000) })),
  asyncHandler(async (req: AuthRequest, res) => {
    let rows: Record<string, string>[];
    try {
      rows = parseCsv(req.body.csv, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true,
      });
    } catch {
      throw new AppError('Could not parse CSV file. Ensure it has valid headers (at least "url").', 400, 'INVALID_CSV');
    }

    if (!rows.length) {
      throw new AppError('CSV file contains no rows.', 400, 'EMPTY_IMPORT');
    }

    const items: ParsedImportItem[] = rows.map((row) => {
      const lower: Record<string, string> = {};
      for (const [k, v] of Object.entries(row)) {
        lower[k.toLowerCase().trim()] = v;
      }
      const rawTags = lower.tags || '';
      return {
        url: lower.url || lower.link || lower.href || '',
        title: lower.title || lower.name || '',
        description: lower.description || lower.summary || '',
        category: lower.category || '',
        resourceType: lower.type || lower.resourcetype || '',
        tags: rawTags ? rawTags.split(/[;|,]/).map((t) => t.trim()).filter(Boolean) : [],
        personalNotes: lower.notes || lower.personalnotes || '',
        collectionName: lower.collection || lower.folder || '',
        importance: lower.importance ? Number.parseInt(lower.importance, 10) : 3,
      };
    });

    const result = await importResourcesBatch(req.user!.id, items);
    res.json(result);
  })
);

// GET /api/io/export/csv
router.get(
  '/export/csv',
  asyncHandler(async (req: AuthRequest, res) => {
    const resources = await prisma.resource.findMany({
      where: { userId: req.user!.id },
      include: {
        collection: { select: { name: true } },
        tags: { include: { tag: { select: { name: true } } } },
      },
      orderBy: { savedAt: 'desc' },
    });

    const headers = [
      'title',
      'url',
      'domain',
      'description',
      'type',
      'category',
      'collection',
      'tags',
      'importance',
      'notes',
      'keyTakeaways',
      'visitCount',
      'isArchived',
      'savedAt',
    ];

    const lines = [
      headers.join(','),
      ...resources.map((r) =>
        [
          r.title,
          r.url,
          r.domain,
          r.description,
          r.resourceType,
          r.category,
          r.collection?.name || '',
          r.tags.map((rt) => rt.tag.name).join('; '),
          r.importance,
          r.personalNotes,
          r.keyTakeaways,
          r.visitCount,
          r.isArchived,
          r.savedAt.toISOString(),
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    await logActivity({
      userId: req.user!.id,
      type: 'export_completed',
      entityType: 'system',
      title: `Exported ${resources.length} resources as CSV`,
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="webmemory-resources.csv"');
    res.send(lines.join('\n'));
  })
);

// GET /api/io/export/markdown
router.get(
  '/export/markdown',
  asyncHandler(async (req: AuthRequest, res) => {
    const [notes, resourcesWithNotes] = await Promise.all([
      prisma.note.findMany({
        where: { userId: req.user!.id },
        include: { resource: { select: { title: true, url: true } } },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.resource.findMany({
        where: {
          userId: req.user!.id,
          OR: [{ personalNotes: { not: '' } }, { keyTakeaways: { not: '' } }],
        },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    const sections: string[] = [
      '# WebMemory Notes Export',
      `Exported on ${new Date().toISOString()}`,
      '',
      '---',
      '',
      '## Standalone & Linked Notes',
      '',
    ];

    if (notes.length === 0) {
      sections.push('_No notes saved yet._', '');
    } else {
      for (const n of notes) {
        sections.push(`### ${n.title}`);
        if (n.resource) {
          sections.push(`- **Linked Resource:** [${n.resource.title}](${n.resource.url})`);
        }
        if (n.tags) sections.push(`- **Tags:** ${n.tags}`);
        sections.push(`- **Updated:** ${n.updatedAt.toISOString()}`);
        sections.push('');
        if (n.content) sections.push(n.content, '');
        if (n.keyPoints) sections.push('**Key Points:**', n.keyPoints, '');
        if (n.highlights) sections.push('**Highlights:**', n.highlights, '');
        sections.push('---', '');
      }
    }

    sections.push('## Resource Notes & Takeaways', '');
    for (const r of resourcesWithNotes) {
      sections.push(`### [${r.title}](${r.url})`);
      sections.push(`- **Domain:** ${r.domain} | **Category:** ${r.category}`);
      if (r.personalNotes) sections.push('', r.personalNotes);
      if (r.keyTakeaways) sections.push('', '**Key Takeaways:**', r.keyTakeaways);
      sections.push('', '---', '');
    }

    await logActivity({
      userId: req.user!.id,
      type: 'export_completed',
      entityType: 'system',
      title: `Exported notes as Markdown`,
    });

    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="webmemory-notes.md"');
    res.send(sections.join('\n'));
  })
);

// GET /api/io/export/json
router.get(
  '/export/json',
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const [user, collections, tags, resources, notes, relationships, noteLinks, activities] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, name: true, bio: true, createdAt: true },
      }),
      prisma.collection.findMany({ where: { userId } }),
      prisma.tag.findMany({ where: { userId } }),
      prisma.resource.findMany({
        where: { userId },
        include: { tags: { include: { tag: { select: { name: true } } } } },
      }),
      prisma.note.findMany({ where: { userId } }),
      prisma.resourceRelationship.findMany({ where: { userId } }),
      prisma.noteLink.findMany({ where: { userId } }),
      prisma.activity.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 500 }),
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      version: '1.0',
      platform: 'WebMemory',
      user,
      collections,
      tags,
      resources: resources.map((r) => ({
        ...r,
        tags: r.tags.map((rt) => rt.tag.name),
      })),
      notes,
      relationships,
      noteLinks,
      activities,
    };

    await logActivity({
      userId,
      type: 'export_completed',
      entityType: 'system',
      title: 'Exported complete JSON backup',
    });

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="webmemory-backup.json"');
    res.send(JSON.stringify(payload, null, 2));
  })
);

export default router;
