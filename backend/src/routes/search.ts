import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/errors';
import { requireAuth, type AuthRequest } from '../middleware/auth';
import { searchNoteIdsFts, searchResourceIdsFts } from '../lib/fts';
import { formatResource } from './resources';

const router = Router();
router.use(requireAuth);

// GET /api/search?q=...&category=&domain=&tag=&dateFrom=&dateTo=&saveHistory=true
router.get(
  '/',
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const domain = typeof req.query.domain === 'string' ? req.query.domain.trim().toLowerCase() : '';
    const tag = typeof req.query.tag === 'string' ? req.query.tag.trim().toLowerCase() : '';
    const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom : '';
    const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo : '';
    const saveHistory = req.query.saveHistory === 'true';

    const where: any = { userId };
    if (category) where.category = category;
    if (domain) where.domain = { contains: domain };
    if (tag) where.tags = { some: { tag: { name: tag } } };
    if (dateFrom || dateTo) {
      where.savedAt = {};
      if (dateFrom) {
        const d = new Date(dateFrom);
        if (!Number.isNaN(d.getTime())) where.savedAt.gte = d;
      }
      if (dateTo) {
        const d = new Date(dateTo);
        if (!Number.isNaN(d.getTime())) where.savedAt.lte = d;
      }
    }

    let orderedIds: string[] = [];
    if (q) {
      orderedIds = await searchResourceIdsFts(userId, q, 50);
      if (orderedIds.length > 0) {
        where.id = { in: orderedIds };
      } else {
        where.OR = [
          { title: { contains: q } },
          { url: { contains: q } },
          { domain: { contains: q } },
          { description: { contains: q } },
          { personalNotes: { contains: q } },
          { category: { contains: q } },
          { collection: { name: { contains: q } } },
          { tags: { some: { tag: { name: { contains: q.toLowerCase() } } } } },
        ];
      }
    }

    const [rawResources, collections, noteIds] = await Promise.all([
      prisma.resource.findMany({
        where,
        include: {
          collection: { select: { id: true, name: true, color: true, icon: true } },
          tags: { include: { tag: true } },
          _count: { select: { notes: true, sourceRelationships: true, targetRelationships: true } },
        },
        take: 30,
        orderBy: q ? undefined : { savedAt: 'desc' },
      }),
      q
        ? prisma.collection.findMany({
            where: {
              userId,
              OR: [{ name: { contains: q } }, { description: { contains: q } }],
            },
            include: { _count: { select: { resources: true } } },
            take: 8,
          })
        : Promise.resolve([]),
      q ? searchNoteIdsFts(userId, q, 20) : Promise.resolve([]),
    ]);

    // Preserve FTS5 BM25 ranking
    let resources = rawResources;
    if (orderedIds.length > 0) {
      const rankMap = new Map(orderedIds.map((id, idx) => [id, idx]));
      resources = [...rawResources].sort(
        (a, b) => (rankMap.get(a.id) ?? 9999) - (rankMap.get(b.id) ?? 9999)
      );
    }

    const notes = q
      ? await prisma.note.findMany({
          where: {
            userId,
            ...(noteIds.length > 0
              ? { id: { in: noteIds } }
              : {
                  OR: [
                    { title: { contains: q } },
                    { content: { contains: q } },
                    { keyPoints: { contains: q } },
                    { tags: { contains: q } },
                  ],
                }),
          },
          include: {
            resource: { select: { id: true, title: true, domain: true } },
          },
          take: 15,
        })
      : [];

    const totalResults = resources.length + notes.length + collections.length;

    if (saveHistory && q.length >= 2) {
      await prisma.searchHistory.create({
        data: {
          userId,
          query: q.slice(0, 120),
          filters: JSON.stringify({ category, domain, tag, dateFrom, dateTo }),
          resultCnt: totalResults,
        },
      });
    }

    res.json({
      query: q,
      engine: 'SQLite FTS5',
      totalResults,
      resources: resources.map(formatResource),
      notes,
      collections: collections.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        color: c.color,
        icon: c.icon,
        resourceCount: c._count.resources,
      })),
    });
  })
);

// GET /api/search/suggestions
router.get(
  '/suggestions',
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const [recentHistory, topTags, topCategories, topDomains] = await Promise.all([
      prisma.searchHistory.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 12,
      }),
      prisma.tag.findMany({
        where: { userId },
        include: { _count: { select: { resources: true } } },
        orderBy: { resources: { _count: 'desc' } },
        take: 8,
      }),
      prisma.resource.groupBy({
        by: ['category'],
        where: { userId },
        _count: { category: true },
        orderBy: { _count: { category: 'desc' } },
        take: 8,
      }),
      prisma.resource.groupBy({
        by: ['domain'],
        where: { userId },
        _count: { domain: true },
        orderBy: { _count: { domain: 'desc' } },
        take: 8,
      }),
    ]);

    // Deduplicate recent queries while keeping newest first
    const seen = new Set<string>();
    const recentSearches = recentHistory
      .filter((h) => {
        const key = h.query.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 6);

    res.json({
      recentSearches,
      tags: topTags.map((t) => ({ name: t.name, count: t._count.resources, color: t.color })),
      categories: topCategories.map((c) => ({ name: c.category, count: c._count.category })),
      domains: topDomains.map((d) => ({ name: d.domain, count: d._count.domain })),
    });
  })
);

// DELETE /api/search/history
router.delete(
  '/history',
  asyncHandler(async (req: AuthRequest, res) => {
    await prisma.searchHistory.deleteMany({ where: { userId: req.user!.id } });
    res.json({ message: 'Search history cleared.' });
  })
);

export default router;
