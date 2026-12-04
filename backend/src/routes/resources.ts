import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError, asyncHandler } from '../lib/errors';
import { requireAuth, type AuthRequest } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { metadataLimiter } from '../middleware/rateLimit';
import {
  extractMetadataSafely,
  fallbackFavicon,
  inferResourceTypeAndCategory,
  normalizeUrl,
} from '../lib/url';
import { logActivity } from '../lib/activity';
import { removeResourceFts, searchResourceIdsFts, syncResourceFts } from '../lib/fts';

const router = Router();
router.use(requireAuth);

const resourceTypes = [
  'website',
  'article',
  'video',
  'documentation',
  'research',
  'learning',
  'reference',
] as const;

const createResourceSchema = z.object({
  url: z.string().trim().min(1, 'URL is required').max(2048),
  title: z.string().trim().min(1).max(240).optional(),
  description: z.string().trim().max(1000).optional().default(''),
  favicon: z.string().trim().max(2048).nullable().optional(),
  thumbnail: z.string().trim().max(2048).nullable().optional(),
  resourceType: z.enum(resourceTypes).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(25).optional().default([]),
  personalNotes: z.string().max(20000).optional().default(''),
  highlights: z.string().max(10000).optional().default(''),
  keyTakeaways: z.string().max(5000).optional().default(''),
  collectionId: z.string().nullable().optional(),
  importance: z.number().int().min(1).max(5).optional().default(3),
  autoFetchMetadata: z.boolean().optional().default(false),
});

const updateResourceSchema = z.object({
  url: z.string().trim().min(1).max(2048).optional(),
  title: z.string().trim().min(1).max(240).optional(),
  description: z.string().trim().max(1000).optional(),
  favicon: z.string().trim().max(2048).nullable().optional(),
  thumbnail: z.string().trim().max(2048).nullable().optional(),
  resourceType: z.enum(resourceTypes).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(25).optional(),
  personalNotes: z.string().max(20000).optional(),
  highlights: z.string().max(10000).optional(),
  keyTakeaways: z.string().max(5000).optional(),
  collectionId: z.string().nullable().optional(),
  importance: z.number().int().min(1).max(5).optional(),
  isArchived: z.boolean().optional(),
});

const TAG_COLORS = ['#8b5cf6', '#3b82f6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#6366f1', '#14b8a6'];

export function formatResource(r: any) {
  return {
    id: r.id,
    url: r.url,
    normalizedUrl: r.normalizedUrl,
    title: r.title,
    domain: r.domain,
    description: r.description,
    favicon: r.favicon || fallbackFavicon(r.domain),
    thumbnail: r.thumbnail,
    resourceType: r.resourceType,
    category: r.category,
    personalNotes: r.personalNotes,
    highlights: r.highlights,
    keyTakeaways: r.keyTakeaways,
    importance: r.importance,
    isArchived: r.isArchived,
    visitCount: r.visitCount,
    savedAt: r.savedAt,
    lastVisitedAt: r.lastVisitedAt,
    updatedAt: r.updatedAt,
    collectionId: r.collectionId,
    collection: r.collection || null,
    tags: Array.isArray(r.tags) ? r.tags.map((rt: any) => rt.tag || rt) : [],
    connectionCount: r._count
      ? (r._count.sourceRelationships || 0) + (r._count.targetRelationships || 0)
      : undefined,
    noteCount: r._count ? r._count.notes : undefined,
  };
}

async function resolveUserTags(userId: string, tagNames: string[]): Promise<string[]> {
  const unique = [...new Set(tagNames.map((t) => t.trim().toLowerCase()).filter(Boolean))];
  const ids: string[] = [];
  for (const name of unique) {
    const color = TAG_COLORS[name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % TAG_COLORS.length];
    const tag = await prisma.tag.upsert({
      where: { userId_name: { userId, name } },
      create: { userId, name, color },
      update: {},
      select: { id: true },
    });
    ids.push(tag.id);
  }
  return ids;
}

// POST /api/resources/metadata — Safe SSRF-guarded metadata extraction
router.post(
  '/metadata',
  metadataLimiter,
  validateBody(z.object({ url: z.string().trim().min(1).max(2048) })),
  asyncHandler(async (req, res) => {
    const metadata = await extractMetadataSafely(req.body.url);
    res.json({ metadata });
  })
);

// GET /api/resources/meta/facets — Categories & domains for filter dropdowns
router.get(
  '/meta/facets',
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const [categories, domains, tags] = await Promise.all([
      prisma.resource.groupBy({
        by: ['category'],
        where: { userId },
        _count: { category: true },
        orderBy: { _count: { category: 'desc' } },
      }),
      prisma.resource.groupBy({
        by: ['domain'],
        where: { userId },
        _count: { domain: true },
        orderBy: { _count: { domain: 'desc' } },
        take: 40,
      }),
      prisma.tag.findMany({
        where: { userId },
        include: { _count: { select: { resources: true } } },
        orderBy: { name: 'asc' },
      }),
    ]);

    res.json({
      categories: categories.map((c) => ({ name: c.category, count: c._count.category })),
      domains: domains.map((d) => ({ name: d.domain, count: d._count.domain })),
      tags: tags.map((t) => ({ id: t.id, name: t.name, color: t.color, count: t._count.resources })),
    });
  })
);

// GET /api/resources
router.get(
  '/',
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const resourceType = typeof req.query.type === 'string' ? req.query.type.trim() : '';
    const collectionId = typeof req.query.collectionId === 'string' ? req.query.collectionId.trim() : '';
    const tag = typeof req.query.tag === 'string' ? req.query.tag.trim().toLowerCase() : '';
    const domain = typeof req.query.domain === 'string' ? req.query.domain.trim().toLowerCase() : '';
    const archivedParam = typeof req.query.archived === 'string' ? req.query.archived : 'false';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'savedAt_desc';
    const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || '24'), 10) || 24));

    const where: Prisma.ResourceWhereInput = { userId };

    if (archivedParam === 'true') where.isArchived = true;
    else if (archivedParam === 'false') where.isArchived = false;

    if (category) where.category = category;
    if (resourceType) where.resourceType = resourceType;
    if (collectionId === 'none') where.collectionId = null;
    else if (collectionId) where.collectionId = collectionId;
    if (domain) where.domain = { contains: domain };
    if (tag) {
      where.tags = { some: { tag: { name: tag } } };
    }

    if (q) {
      const ftsIds = await searchResourceIdsFts(userId, q, 200);
      if (ftsIds.length > 0) {
        where.id = { in: ftsIds };
      } else {
        where.OR = [
          { title: { contains: q } },
          { url: { contains: q } },
          { domain: { contains: q } },
          { description: { contains: q } },
          { personalNotes: { contains: q } },
        ];
      }
    }

    let orderBy: Prisma.ResourceOrderByWithRelationInput = { savedAt: 'desc' };
    switch (sort) {
      case 'savedAt_asc':
        orderBy = { savedAt: 'asc' };
        break;
      case 'title_asc':
        orderBy = { title: 'asc' };
        break;
      case 'importance_desc':
        orderBy = { importance: 'desc' };
        break;
      case 'visitCount_desc':
        orderBy = { visitCount: 'desc' };
        break;
      case 'updatedAt_desc':
        orderBy = { updatedAt: 'desc' };
        break;
      case 'lastVisitedAt_desc':
        orderBy = { lastVisitedAt: 'desc' };
        break;
      default:
        orderBy = { savedAt: 'desc' };
    }

    const [total, items] = await Promise.all([
      prisma.resource.count({ where }),
      prisma.resource.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          collection: { select: { id: true, name: true, color: true, icon: true } },
          tags: { include: { tag: true } },
          _count: {
            select: { notes: true, sourceRelationships: true, targetRelationships: true },
          },
        },
      }),
    ]);

    res.json({
      resources: items.map(formatResource),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  })
);

// GET /api/resources/:id
router.get(
  '/:id',
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const resource = await prisma.resource.findFirst({
      where: { id: String(req.params.id), userId },
      include: {
        collection: { select: { id: true, name: true, color: true, icon: true } },
        tags: { include: { tag: true } },
        notes: { orderBy: { updatedAt: 'desc' } },
        sourceRelationships: {
          include: {
            targetResource: {
              select: {
                id: true,
                title: true,
                url: true,
                domain: true,
                favicon: true,
                resourceType: true,
                category: true,
              },
            },
          },
        },
        targetRelationships: {
          include: {
            sourceResource: {
              select: {
                id: true,
                title: true,
                url: true,
                domain: true,
                favicon: true,
                resourceType: true,
                category: true,
              },
            },
          },
        },
      },
    });

    if (!resource) {
      throw new AppError('Resource not found.', 404, 'NOT_FOUND');
    }

    // Rule-based related resources (shared tags, category, domain, collection)
    const tagIds = resource.tags.map((rt) => rt.tagId);
    const connectedIds = new Set<string>([
      resource.id,
      ...resource.sourceRelationships.map((r) => r.targetResourceId),
      ...resource.targetRelationships.map((r) => r.sourceResourceId),
    ]);

    const candidates = await prisma.resource.findMany({
      where: {
        userId,
        isArchived: false,
        id: { notIn: [...connectedIds] },
        OR: [
          { category: resource.category },
          { domain: resource.domain },
          ...(resource.collectionId ? [{ collectionId: resource.collectionId }] : []),
          ...(tagIds.length > 0 ? [{ tags: { some: { tagId: { in: tagIds } } } }] : []),
        ],
      },
      include: {
        tags: { include: { tag: true } },
        collection: { select: { id: true, name: true, color: true, icon: true } },
      },
      take: 20,
    });

    const related = candidates
      .map((c) => {
        const sharedTags = c.tags.filter((rt) => tagIds.includes(rt.tagId)).map((rt) => rt.tag.name);
        let score = sharedTags.length * 3;
        const reasons: string[] = [];
        if (sharedTags.length > 0) reasons.push(`Shared tags: ${sharedTags.join(', ')}`);
        if (c.collectionId && c.collectionId === resource.collectionId) {
          score += 2;
          reasons.push('Same collection');
        }
        if (c.category === resource.category) {
          score += 1.5;
          reasons.push(`Same category (${c.category})`);
        }
        if (c.domain === resource.domain) {
          score += 1;
          reasons.push(`Same domain (${c.domain})`);
        }
        return {
          ...formatResource(c),
          score,
          reasons,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    const relationships = [
      ...resource.sourceRelationships.map((rel) => ({
        id: rel.id,
        direction: 'outgoing' as const,
        relationshipType: rel.relationshipType,
        note: rel.note,
        createdAt: rel.createdAt,
        resource: {
          ...rel.targetResource,
          favicon: rel.targetResource.favicon || fallbackFavicon(rel.targetResource.domain),
        },
      })),
      ...resource.targetRelationships.map((rel) => ({
        id: rel.id,
        direction: 'incoming' as const,
        relationshipType: rel.relationshipType,
        note: rel.note,
        createdAt: rel.createdAt,
        resource: {
          ...rel.sourceResource,
          favicon: rel.sourceResource.favicon || fallbackFavicon(rel.sourceResource.domain),
        },
      })),
    ];

    res.json({
      resource: {
        ...formatResource(resource),
        notes: resource.notes,
        relationships,
        related,
      },
    });
  })
);

// POST /api/resources
router.post(
  '/',
  validateBody(createResourceSchema),
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const data = req.body as z.infer<typeof createResourceSchema>;
    const { url, normalizedUrl, domain } = normalizeUrl(data.url);

    // Duplicate check
    const existing = await prisma.resource.findUnique({
      where: { userId_normalizedUrl: { userId, normalizedUrl } },
      select: { id: true, title: true, url: true },
    });
    if (existing) {
      throw new AppError(
        `You already saved this URL as "${existing.title}".`,
        409,
        'DUPLICATE_RESOURCE',
        { existingId: existing.id, existingTitle: existing.title }
      );
    }

    // Validate collection belongs to user
    if (data.collectionId) {
      const col = await prisma.collection.findFirst({
        where: { id: data.collectionId, userId },
        select: { id: true },
      });
      if (!col) throw new AppError('Selected collection not found.', 404, 'COLLECTION_NOT_FOUND');
    }

    let title = data.title || '';
    let description = data.description || '';
    let favicon = data.favicon || null;
    let thumbnail = data.thumbnail || null;
    let inferred = inferResourceTypeAndCategory(url, domain, title, description);

    if (data.autoFetchMetadata && !title) {
      try {
        const meta = await extractMetadataSafely(url);
        title = title || meta.title;
        description = description || meta.description;
        favicon = favicon || meta.favicon;
        thumbnail = thumbnail || meta.thumbnail;
        inferred = {
          suggestedType: meta.suggestedType,
          suggestedCategory: meta.suggestedCategory,
        };
      } catch {
        // Fallback gracefully if SSRF blocked or unreachable
      }
    }

    if (!title) {
      title = domain
        .split('.')[0]
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
    }
    if (!favicon) favicon = fallbackFavicon(domain);

    const tagIds = await resolveUserTags(userId, data.tags);

    const resource = await prisma.resource.create({
      data: {
        userId,
        collectionId: data.collectionId || null,
        url,
        normalizedUrl,
        title,
        domain,
        description,
        favicon,
        thumbnail,
        resourceType: data.resourceType || inferred.suggestedType,
        category: data.category || inferred.suggestedCategory,
        personalNotes: data.personalNotes || '',
        highlights: data.highlights || '',
        keyTakeaways: data.keyTakeaways || '',
        importance: data.importance ?? 3,
        tags: {
          create: tagIds.map((tagId) => ({ tagId })),
        },
      },
      include: {
        collection: { select: { id: true, name: true, color: true, icon: true } },
        tags: { include: { tag: true } },
        _count: { select: { notes: true, sourceRelationships: true, targetRelationships: true } },
      },
    });

    await syncResourceFts(resource.id);
    await logActivity({
      userId,
      type: 'resource_saved',
      entityType: 'resource',
      entityId: resource.id,
      title: `Saved "${resource.title}"`,
      details: resource.domain,
    });

    res.status(201).json({ resource: formatResource(resource) });
  })
);

// PUT /api/resources/:id
router.put(
  '/:id',
  validateBody(updateResourceSchema),
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const existing = await prisma.resource.findFirst({
      where: { id: String(req.params.id), userId },
    });
    if (!existing) throw new AppError('Resource not found.', 404, 'NOT_FOUND');

    const data = req.body as z.infer<typeof updateResourceSchema>;
    const updateData: Prisma.ResourceUpdateInput = {};

    if (data.url !== undefined) {
      const normalized = normalizeUrl(data.url);
      if (normalized.normalizedUrl !== existing.normalizedUrl) {
        const dup = await prisma.resource.findFirst({
          where: { userId, normalizedUrl: normalized.normalizedUrl, id: { not: existing.id } },
        });
        if (dup) throw new AppError('Another resource with this URL already exists.', 409, 'DUPLICATE_RESOURCE');
      }
      updateData.url = normalized.url;
      updateData.normalizedUrl = normalized.normalizedUrl;
      updateData.domain = normalized.domain;
    }

    if (data.collectionId !== undefined) {
      if (data.collectionId === null || data.collectionId === '') {
        updateData.collection = { disconnect: true };
      } else {
        const col = await prisma.collection.findFirst({
          where: { id: data.collectionId, userId },
          select: { id: true },
        });
        if (!col) throw new AppError('Collection not found.', 404, 'COLLECTION_NOT_FOUND');
        updateData.collection = { connect: { id: col.id } };
      }
    }

    if (data.title !== undefined) updateData.title = data.title;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.favicon !== undefined) updateData.favicon = data.favicon;
    if (data.thumbnail !== undefined) updateData.thumbnail = data.thumbnail;
    if (data.resourceType !== undefined) updateData.resourceType = data.resourceType;
    if (data.category !== undefined) updateData.category = data.category;
    if (data.personalNotes !== undefined) updateData.personalNotes = data.personalNotes;
    if (data.highlights !== undefined) updateData.highlights = data.highlights;
    if (data.keyTakeaways !== undefined) updateData.keyTakeaways = data.keyTakeaways;
    if (data.importance !== undefined) updateData.importance = data.importance;
    if (data.isArchived !== undefined) updateData.isArchived = data.isArchived;

    if (data.tags !== undefined) {
      const tagIds = await resolveUserTags(userId, data.tags);
      await prisma.resourceTag.deleteMany({ where: { resourceId: existing.id } });
      if (tagIds.length > 0) {
        await prisma.resourceTag.createMany({
          data: tagIds.map((tagId) => ({ resourceId: existing.id, tagId })),
        });
      }
    }

    const updated = await prisma.resource.update({
      where: { id: existing.id },
      data: updateData,
      include: {
        collection: { select: { id: true, name: true, color: true, icon: true } },
        tags: { include: { tag: true } },
        _count: { select: { notes: true, sourceRelationships: true, targetRelationships: true } },
      },
    });

    await syncResourceFts(updated.id);

    const activityType =
      data.isArchived === true && !existing.isArchived
        ? 'resource_archived'
        : data.isArchived === false && existing.isArchived
        ? 'resource_restored'
        : 'resource_updated';

    await logActivity({
      userId,
      type: activityType,
      entityType: 'resource',
      entityId: updated.id,
      title:
        activityType === 'resource_archived'
          ? `Archived "${updated.title}"`
          : activityType === 'resource_restored'
          ? `Restored "${updated.title}"`
          : `Updated "${updated.title}"`,
    });

    res.json({ resource: formatResource(updated) });
  })
);

// POST /api/resources/:id/visit
router.post(
  '/:id/visit',
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const existing = await prisma.resource.findFirst({
      where: { id: String(req.params.id), userId },
    });
    if (!existing) throw new AppError('Resource not found.', 404, 'NOT_FOUND');

    const updated = await prisma.resource.update({
      where: { id: existing.id },
      data: {
        visitCount: { increment: 1 },
        lastVisitedAt: new Date(),
      },
      select: { id: true, visitCount: true, lastVisitedAt: true },
    });

    await logActivity({
      userId,
      type: 'resource_visited',
      entityType: 'resource',
      entityId: existing.id,
      title: `Revisited "${existing.title}"`,
      details: existing.domain,
    });

    res.json({ visit: updated });
  })
);

// DELETE /api/resources/:id
router.delete(
  '/:id',
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const existing = await prisma.resource.findFirst({
      where: { id: String(req.params.id), userId },
    });
    if (!existing) throw new AppError('Resource not found.', 404, 'NOT_FOUND');

    await prisma.resource.delete({ where: { id: existing.id } });
    await removeResourceFts(existing.id);

    await logActivity({
      userId,
      type: 'resource_deleted',
      entityType: 'resource',
      entityId: existing.id,
      title: `Deleted "${existing.title}"`,
    });

    res.json({ message: 'Resource deleted.' });
  })
);

export default router;
