import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/errors';
import { requireAuth, type AuthRequest } from '../middleware/auth';
import { formatResource } from './resources';

const router = Router();
router.use(requireAuth);

// GET /api/rediscover
router.get(
  '/',
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const collectionId = typeof req.query.collectionId === 'string' ? req.query.collectionId : '';

    const allResources = await prisma.resource.findMany({
      where: { userId, isArchived: false },
      include: {
        collection: { select: { id: true, name: true, color: true, icon: true } },
        tags: { include: { tag: true } },
        _count: { select: { notes: true, sourceRelationships: true, targetRelationships: true } },
      },
      orderBy: { savedAt: 'asc' },
    });

    const randomResource =
      allResources.length > 0
        ? formatResource(allResources[Math.floor(Math.random() * allResources.length)])
        : null;

    // Resources not visited recently (never visited or oldest lastVisitedAt)
    const forgottenResources = [...allResources]
      .sort((a, b) => {
        if (!a.lastVisitedAt && !b.lastVisitedAt) return a.savedAt.getTime() - b.savedAt.getTime();
        if (!a.lastVisitedAt) return -1;
        if (!b.lastVisitedAt) return 1;
        return a.lastVisitedAt.getTime() - b.lastVisitedAt.getTime();
      })
      .slice(0, 6)
      .map(formatResource);

    // Previously saved research & high-importance items
    const researchResources = allResources
      .filter((r) => r.resourceType === 'research' || r.category.toLowerCase().includes('research') || r.importance >= 4)
      .sort((a, b) => b.importance - a.importance || a.savedAt.getTime() - b.savedAt.getTime())
      .slice(0, 6)
      .map(formatResource);

    // Rule-based related clusters centered around a random/spotlight resource
    const seedResource = randomResource
      ? allResources.find((r) => r.id === randomResource.id)
      : null;

    let relatedToSpotlight: any[] = [];
    if (seedResource) {
      const seedTags = new Set(seedResource.tags.map((rt) => rt.tag.name));
      relatedToSpotlight = allResources
        .filter((r) => r.id !== seedResource.id)
        .map((r) => {
          const sharedTags = r.tags.map((rt) => rt.tag.name).filter((t) => seedTags.has(t));
          let score = sharedTags.length * 3;
          const reasons: string[] = [];
          if (sharedTags.length > 0) reasons.push(`Shared tags: ${sharedTags.join(', ')}`);
          if (r.category === seedResource.category) {
            score += 2;
            reasons.push(`Same category (${r.category})`);
          }
          if (r.collectionId && r.collectionId === seedResource.collectionId) {
            score += 2;
            reasons.push('Same collection');
          }
          if (r.domain === seedResource.domain) {
            score += 1;
            reasons.push(`Same domain`);
          }
          return { ...formatResource(r), score, reasons };
        })
        .filter((r) => r.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 4);
    }

    // Oldest notes
    const oldNotes = await prisma.note.findMany({
      where: { userId },
      include: {
        resource: { select: { id: true, title: true, domain: true, favicon: true } },
      },
      orderBy: { updatedAt: 'asc' },
      take: 6,
    });

    // Selected collection rediscovery
    const collections = await prisma.collection.findMany({
      where: { userId },
      select: { id: true, name: true, color: true, icon: true },
      orderBy: { name: 'asc' },
    });

    const activeCollectionId = collectionId || collections[0]?.id || '';
    const collectionResources = activeCollectionId
      ? allResources.filter((r) => r.collectionId === activeCollectionId).slice(0, 6).map(formatResource)
      : [];

    res.json({
      method: 'Rule-based local discovery (shared tags, categories, collections, visit recency)',
      randomResource,
      forgottenResources,
      researchResources,
      relatedToSpotlight,
      oldNotes,
      collections,
      selectedCollectionId: activeCollectionId,
      collectionResources,
    });
  })
);

router.get(
  '/random',
  asyncHandler(async (req: AuthRequest, res) => {
    const excludeId = typeof req.query.exclude === 'string' ? req.query.exclude : '';
    const resources = await prisma.resource.findMany({
      where: {
        userId: req.user!.id,
        isArchived: false,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      include: {
        collection: { select: { id: true, name: true, color: true, icon: true } },
        tags: { include: { tag: true } },
        _count: { select: { notes: true, sourceRelationships: true, targetRelationships: true } },
      },
    });

    if (resources.length === 0) {
      res.json({ resource: null });
      return;
    }

    const pick = resources[Math.floor(Math.random() * resources.length)];
    res.json({ resource: formatResource(pick) });
  })
);

export default router;
