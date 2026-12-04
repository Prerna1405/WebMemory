import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AppError, asyncHandler } from '../lib/errors';
import { requireAuth, type AuthRequest } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { logActivity } from '../lib/activity';
import { fallbackFavicon } from '../lib/url';

const router = Router();
router.use(requireAuth);

const createRelationshipSchema = z.object({
  sourceResourceId: z.string().min(1),
  targetResourceId: z.string().min(1),
  relationshipType: z
    .enum(['related', 'prerequisite', 'follow-up', 'supports', 'contradicts', 'reference', 'inspired-by'])
    .optional()
    .default('related'),
  note: z.string().trim().max(300).optional().default(''),
});

// GET /api/graph
router.get(
  '/',
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const tag = typeof req.query.tag === 'string' ? req.query.tag.trim().toLowerCase() : '';
    const collectionId = typeof req.query.collectionId === 'string' ? req.query.collectionId.trim() : '';
    const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom : '';
    const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const includeAuto = typeof req.query.includeAuto === 'string' ? req.query.includeAuto : 'true';
    const edgeTypesParam = typeof req.query.edgeTypes === 'string' ? req.query.edgeTypes : '';
    const enabledAutoTypes = edgeTypesParam
      ? new Set(edgeTypesParam.split(',').map((s) => s.trim()))
      : new Set(['manual', 'tag', 'collection', 'category', 'domain']);

    const where: any = { userId, isArchived: false };
    if (category) where.category = category;
    if (collectionId) where.collectionId = collectionId;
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

    const [resources, manualRelationships] = await Promise.all([
      prisma.resource.findMany({
        where,
        include: {
          collection: { select: { id: true, name: true, color: true, icon: true } },
          tags: { include: { tag: true } },
          _count: { select: { notes: true } },
        },
        orderBy: { savedAt: 'desc' },
        take: 250,
      }),
      prisma.resourceRelationship.findMany({
        where: { userId },
      }),
    ]);

    const resourceIds = new Set(resources.map((r) => r.id));

    interface GraphEdge {
      id: string;
      source: string;
      target: string;
      edgeType: 'manual' | 'tag' | 'collection' | 'category' | 'domain';
      label: string;
      relationshipId?: string;
      relationshipType?: string;
      note?: string;
      weight: number;
    }

    const edges: GraphEdge[] = [];
    const seenPairs = new Set<string>();
    const pairKey = (a: string, b: string) => (a < b ? `${a}::${b}` : `${b}::${a}`);

    // 1. Manual relationships always have highest priority
    if (enabledAutoTypes.has('manual')) {
      for (const rel of manualRelationships) {
        if (!resourceIds.has(rel.sourceResourceId) || !resourceIds.has(rel.targetResourceId)) continue;
        const key = pairKey(rel.sourceResourceId, rel.targetResourceId);
        seenPairs.add(key);
        edges.push({
          id: `manual-${rel.id}`,
          source: rel.sourceResourceId,
          target: rel.targetResourceId,
          edgeType: 'manual',
          label: rel.relationshipType,
          relationshipId: rel.id,
          relationshipType: rel.relationshipType,
          note: rel.note,
          weight: 5,
        });
      }
    }

    // 2. Smart auto-inferred edges (keep graph clean by limiting redundant links)
    if (includeAuto !== 'false' && resources.length <= 180) {
      for (let i = 0; i < resources.length; i++) {
        const a = resources[i];
        const aTags = new Set(a.tags.map((rt) => rt.tag.name));

        for (let j = i + 1; j < resources.length; j++) {
          const b = resources[j];
          const key = pairKey(a.id, b.id);
          if (seenPairs.has(key)) continue;

          // Shared tags (strongest automatic connection)
          if (enabledAutoTypes.has('tag') && aTags.size > 0 && b.tags.length > 0) {
            const shared = b.tags.map((rt) => rt.tag.name).filter((t) => aTags.has(t));
            if (shared.length > 0) {
              seenPairs.add(key);
              edges.push({
                id: `tag-${a.id}-${b.id}`,
                source: a.id,
                target: b.id,
                edgeType: 'tag',
                label: shared.length > 1 ? `${shared.length} tags` : `#${shared[0]}`,
                weight: Math.min(4, 1 + shared.length),
              });
              continue;
            }
          }

          // Same collection
          if (enabledAutoTypes.has('collection') && a.collectionId && a.collectionId === b.collectionId) {
            seenPairs.add(key);
            edges.push({
              id: `col-${a.id}-${b.id}`,
              source: a.id,
              target: b.id,
              edgeType: 'collection',
              label: a.collection?.name || 'Same collection',
              weight: 2,
            });
            continue;
          }

          // Same domain
          if (enabledAutoTypes.has('domain') && a.domain === b.domain) {
            seenPairs.add(key);
            edges.push({
              id: `dom-${a.id}-${b.id}`,
              source: a.id,
              target: b.id,
              edgeType: 'domain',
              label: a.domain,
              weight: 1.5,
            });
            continue;
          }

          // Same category (only if neither graph is huge to keep uncluttered)
          if (enabledAutoTypes.has('category') && resources.length <= 50 && a.category === b.category && a.category !== 'General') {
            seenPairs.add(key);
            edges.push({
              id: `cat-${a.id}-${b.id}`,
              source: a.id,
              target: b.id,
              edgeType: 'category',
              label: a.category,
              weight: 1,
            });
          }
        }
      }
    }

    // Compute degree per node
    const degree = new Map<string, number>();
    for (const e of edges) {
      degree.set(e.source, (degree.get(e.source) || 0) + 1);
      degree.set(e.target, (degree.get(e.target) || 0) + 1);
    }

    // Cluster-aware radial layout grouped by category/collection
    const groups = new Map<string, typeof resources>();
    for (const r of resources) {
      const groupKey = r.collection?.name || r.category || 'General';
      if (!groups.has(groupKey)) groups.set(groupKey, []);
      groups.get(groupKey)!.push(r);
    }

    const groupEntries = [...groups.entries()];
    const numGroups = Math.max(1, groupEntries.length);
    const outerRadius = numGroups === 1 ? 0 : Math.max(290, numGroups * 95);

    const nodes = groupEntries.flatMap(([groupName, items], gIdx) => {
      const groupAngle = (2 * Math.PI * gIdx) / numGroups - Math.PI / 2;
      const cx = numGroups === 1 ? 0 : Math.cos(groupAngle) * outerRadius;
      const cy = numGroups === 1 ? 0 : Math.sin(groupAngle) * outerRadius;
      const innerRadius = items.length === 1 ? 0 : Math.max(110, items.length * 38);

      return items.map((r, i) => {
        const angle = (2 * Math.PI * i) / Math.max(1, items.length);
        const ringFactor = items.length > 8 && i % 2 === 1 ? 0.6 : 1;
        const x = Math.round(cx + Math.cos(angle) * innerRadius * ringFactor);
        const y = Math.round(cy + Math.sin(angle) * innerRadius * ringFactor);

        const matchesSearch =
          !q ||
          r.title.toLowerCase().includes(q) ||
          r.domain.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.tags.some((rt) => rt.tag.name.toLowerCase().includes(q));

        return {
          id: r.id,
          type: 'memoryNode',
          position: { x, y },
          data: {
            id: r.id,
            title: r.title,
            url: r.url,
            domain: r.domain,
            description: r.description,
            favicon: r.favicon || fallbackFavicon(r.domain),
            resourceType: r.resourceType,
            category: r.category,
            personalNotes: r.personalNotes,
            importance: r.importance,
            savedAt: r.savedAt,
            collection: r.collection,
            tags: r.tags.map((rt) => rt.tag),
            noteCount: r._count.notes,
            degree: degree.get(r.id) || 0,
            groupName,
            matchesSearch,
          },
        };
      });
    });

    res.json({
      nodes,
      edges,
      stats: {
        nodeCount: nodes.length,
        edgeCount: edges.length,
        manualEdgeCount: edges.filter((e) => e.edgeType === 'manual').length,
        groupCount: groupEntries.length,
      },
    });
  })
);

// POST /api/graph/relationships
router.post(
  '/relationships',
  validateBody(createRelationshipSchema),
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const { sourceResourceId, targetResourceId, relationshipType, note } = req.body as z.infer<
      typeof createRelationshipSchema
    >;

    if (sourceResourceId === targetResourceId) {
      throw new AppError('Cannot connect a resource to itself.', 400, 'SELF_RELATIONSHIP');
    }

    const [source, target] = await Promise.all([
      prisma.resource.findFirst({ where: { id: sourceResourceId, userId }, select: { id: true, title: true } }),
      prisma.resource.findFirst({ where: { id: targetResourceId, userId }, select: { id: true, title: true } }),
    ]);

    if (!source || !target) {
      throw new AppError('One or both resources were not found.', 404, 'NOT_FOUND');
    }

    // Check reverse duplicate too
    const existingReverse = await prisma.resourceRelationship.findFirst({
      where: {
        userId,
        OR: [
          { sourceResourceId, targetResourceId },
          { sourceResourceId: targetResourceId, targetResourceId: sourceResourceId },
        ],
      },
    });

    let relationship;
    if (existingReverse) {
      relationship = await prisma.resourceRelationship.update({
        where: { id: existingReverse.id },
        data: { relationshipType, note },
      });
    } else {
      relationship = await prisma.resourceRelationship.create({
        data: { userId, sourceResourceId, targetResourceId, relationshipType, note },
      });

      await logActivity({
        userId,
        type: 'relationship_added',
        entityType: 'relationship',
        entityId: relationship.id,
        title: `Connected "${source.title}" → "${target.title}"`,
        details: relationshipType,
      });
    }

    res.status(201).json({ relationship });
  })
);

// DELETE /api/graph/relationships/:id
router.delete(
  '/relationships/:id',
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const existing = await prisma.resourceRelationship.findFirst({
      where: { id: String(req.params.id), userId },
    });
    if (!existing) throw new AppError('Relationship not found.', 404, 'NOT_FOUND');

    await prisma.resourceRelationship.delete({ where: { id: existing.id } });
    await logActivity({
      userId,
      type: 'relationship_removed',
      entityType: 'relationship',
      entityId: existing.id,
      title: 'Removed a resource connection',
    });

    res.json({ message: 'Relationship removed.' });
  })
);

export default router;
