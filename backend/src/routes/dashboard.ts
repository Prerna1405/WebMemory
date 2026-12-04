import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/errors';
import { requireAuth, type AuthRequest } from '../middleware/auth';
import { formatResource } from './resources';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;

    const [
      totalResources,
      totalCollections,
      totalManualLinks,
      totalNotes,
      recentlySavedRaw,
      mostVisitedRaw,
      recentlyAccessedRaw,
      mostRelevantRaw,
      recentlyUpdatedRaw,
      collections,
      allUserResourcesForStats,
    ] = await Promise.all([
      prisma.resource.count({ where: { userId, isArchived: false } }),
      prisma.collection.count({ where: { userId } }),
      prisma.resourceRelationship.count({ where: { userId } }),
      prisma.note.count({ where: { userId } }),
      prisma.resource.findMany({
        where: { userId, isArchived: false },
        orderBy: { savedAt: 'desc' },
        take: 6,
        include: {
          collection: { select: { id: true, name: true, color: true, icon: true } },
          tags: { include: { tag: true } },
          _count: { select: { notes: true, sourceRelationships: true, targetRelationships: true } },
        },
      }),
      prisma.resource.findMany({
        where: { userId, isArchived: false, visitCount: { gt: 0 } },
        orderBy: { visitCount: 'desc' },
        take: 5,
        include: {
          collection: { select: { id: true, name: true, color: true, icon: true } },
          tags: { include: { tag: true } },
          _count: { select: { notes: true, sourceRelationships: true, targetRelationships: true } },
        },
      }),
      prisma.resource.findMany({
        where: { userId, isArchived: false, lastVisitedAt: { not: null } },
        orderBy: { lastVisitedAt: 'desc' },
        take: 6,
        include: {
          collection: { select: { id: true, name: true, color: true, icon: true } },
          tags: { include: { tag: true } },
          _count: { select: { notes: true, sourceRelationships: true, targetRelationships: true } },
        },
      }),
      prisma.resource.findMany({
        where: { userId, isArchived: false },
        orderBy: [{ importance: 'desc' }, { visitCount: 'desc' }, { savedAt: 'desc' }],
        take: 6,
        include: {
          collection: { select: { id: true, name: true, color: true, icon: true } },
          tags: { include: { tag: true } },
          _count: { select: { notes: true, sourceRelationships: true, targetRelationships: true } },
        },
      }),
      prisma.resource.findMany({
        where: { userId, isArchived: false },
        orderBy: { updatedAt: 'desc' },
        take: 6,
        include: {
          collection: { select: { id: true, name: true, color: true, icon: true } },
          tags: { include: { tag: true } },
          _count: { select: { notes: true, sourceRelationships: true, targetRelationships: true } },
        },
      }),
      prisma.collection.findMany({
        where: { userId },
        include: { _count: { select: { resources: { where: { isArchived: false } } } } },
        orderBy: { updatedAt: 'desc' },
        take: 6,
      }),
      prisma.resource.findMany({
        where: { userId, isArchived: false },
        select: {
          id: true,
          category: true,
          savedAt: true,
          tags: { select: { tagId: true } },
          sourceRelationships: { select: { id: true } },
          targetRelationships: { select: { id: true } },
        },
      }),
    ]);

    // Connected resources count (resources with at least 1 manual link or shared tag)
    const tagFrequency = new Map<string, number>();
    for (const r of allUserResourcesForStats) {
      for (const rt of r.tags) {
        tagFrequency.set(rt.tagId, (tagFrequency.get(rt.tagId) || 0) + 1);
      }
    }
    const connectedResourcesCount = allUserResourcesForStats.filter(
      (r) =>
        r.sourceRelationships.length > 0 ||
        r.targetRelationships.length > 0 ||
        r.tags.some((rt) => (tagFrequency.get(rt.tagId) || 0) > 1)
    ).length;

    // Weekly saving activity (last 8 weeks)
    const now = new Date();
    const weeks: { label: string; count: number; start: Date; end: Date }[] = [];
    for (let i = 7; i >= 0; i--) {
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      end.setDate(end.getDate() - i * 7);
      const start = new Date(end);
      start.setDate(start.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      const label = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      weeks.push({ label, count: 0, start, end });
    }
    for (const r of allUserResourcesForStats) {
      const t = r.savedAt.getTime();
      const bucket = weeks.find((w) => t >= w.start.getTime() && t <= w.end.getTime());
      if (bucket) bucket.count += 1;
    }

    // Category distribution
    const catMap = new Map<string, number>();
    for (const r of allUserResourcesForStats) {
      catMap.set(r.category, (catMap.get(r.category) || 0) + 1);
    }
    const categoryDistribution = [...catMap.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // Continue exploring: least recently visited or unvisited with high importance
    const continueExploringRaw = await prisma.resource.findMany({
      where: { userId, isArchived: false },
      orderBy: [{ lastVisitedAt: 'asc' }, { importance: 'desc' }],
      take: 4,
      include: {
        collection: { select: { id: true, name: true, color: true, icon: true } },
        tags: { include: { tag: true } },
        _count: { select: { notes: true, sourceRelationships: true, targetRelationships: true } },
      },
    });

    res.json({
      stats: {
        totalResources,
        totalCollections,
        connectedResources: connectedResourcesCount,
        totalManualLinks,
        totalNotes,
      },
      weeklyActivity: weeks.map(({ label, count }) => ({ label, count })),
      categoryDistribution,
      recentlySaved: recentlySavedRaw.map(formatResource),
      mostVisited: mostVisitedRaw.map(formatResource),
      recentlyAccessed: recentlyAccessedRaw.map(formatResource),
      continueExploring: continueExploringRaw.map(formatResource),
      mostRelevant: mostRelevantRaw.map(formatResource),
      recentlyUpdated: recentlyUpdatedRaw.map(formatResource),
      collections: collections.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        icon: c.icon,
        color: c.color,
        resourceCount: c._count.resources,
      })),
    });
  })
);

export default router;
