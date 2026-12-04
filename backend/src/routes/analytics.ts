import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/errors';
import { requireAuth, type AuthRequest } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;

    const [resources, collections, tags, relationships, activities, notesCount] = await Promise.all([
      prisma.resource.findMany({
        where: { userId },
        select: {
          id: true,
          domain: true,
          category: true,
          resourceType: true,
          importance: true,
          visitCount: true,
          isArchived: true,
          savedAt: true,
          collectionId: true,
        },
      }),
      prisma.collection.findMany({
        where: { userId },
        include: { _count: { select: { resources: true } } },
        orderBy: { resources: { _count: 'desc' } },
      }),
      prisma.tag.findMany({
        where: { userId },
        include: { _count: { select: { resources: true } } },
        orderBy: { resources: { _count: 'desc' } },
        take: 12,
      }),
      prisma.resourceRelationship.count({ where: { userId } }),
      prisma.activity.findMany({
        where: { userId },
        select: { type: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
      prisma.note.count({ where: { userId } }),
    ]);

    const now = new Date();

    // Saved per week (last 10 weeks)
    const weekly = [];
    for (let i = 9; i >= 0; i--) {
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      end.setDate(end.getDate() - i * 7);
      const start = new Date(end);
      start.setDate(start.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      const count = resources.filter(
        (r) => r.savedAt.getTime() >= start.getTime() && r.savedAt.getTime() <= end.getTime()
      ).length;
      weekly.push({
        label: start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        count,
      });
    }

    // Saved per month (last 6 months)
    const monthly = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const next = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const count = resources.filter(
        (r) => r.savedAt.getTime() >= d.getTime() && r.savedAt.getTime() < next.getTime()
      ).length;
      monthly.push({
        label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        count,
      });
    }

    // Most common domains
    const domainMap = new Map<string, number>();
    const categoryMap = new Map<string, number>();
    const typeMap = new Map<string, number>();
    for (const r of resources) {
      domainMap.set(r.domain, (domainMap.get(r.domain) || 0) + 1);
      categoryMap.set(r.category, (categoryMap.get(r.category) || 0) + 1);
      typeMap.set(r.resourceType, (typeMap.get(r.resourceType) || 0) + 1);
    }

    const topDomains = [...domainMap.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const categoryDistribution = [...categoryMap.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const typeDistribution = [...typeMap.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const collectionDistribution = collections.map((c) => ({
      name: c.name,
      value: c._count.resources,
      color: c.color,
    }));

    const topTags = tags.map((t) => ({ name: t.name, count: t._count.resources, color: t.color }));

    // Learning activity timeline (last 14 days)
    const activityTimeline = [];
    for (let i = 13; i >= 0; i--) {
      const dayStart = new Date(now);
      dayStart.setHours(0, 0, 0, 0);
      dayStart.setDate(dayStart.getDate() - i);
      const dayEnd = new Date(dayStart);
      dayEnd.setHours(23, 59, 59, 999);
      const dayEvents = activities.filter(
        (a) => a.createdAt.getTime() >= dayStart.getTime() && a.createdAt.getTime() <= dayEnd.getTime()
      );
      activityTimeline.push({
        label: dayStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        saves: dayEvents.filter((e) => e.type === 'resource_saved').length,
        notes: dayEvents.filter((e) => e.type === 'note_created' || e.type === 'note_updated').length,
        connections: dayEvents.filter((e) => e.type === 'relationship_added').length,
        total: dayEvents.length,
      });
    }

    res.json({
      summary: {
        totalResources: resources.length,
        activeResources: resources.filter((r) => !r.isArchived).length,
        archivedResources: resources.filter((r) => r.isArchived).length,
        totalCollections: collections.length,
        totalNotes: notesCount,
        totalRelationships: relationships,
        totalVisits: resources.reduce((sum, r) => sum + r.visitCount, 0),
        uniqueDomains: domainMap.size,
      },
      weekly,
      monthly,
      topDomains,
      topTags,
      categoryDistribution,
      typeDistribution,
      collectionDistribution,
      activityTimeline,
    });
  })
);

export default router;
