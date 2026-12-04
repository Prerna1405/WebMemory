import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AppError, asyncHandler } from '../lib/errors';
import { requireAuth, type AuthRequest } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { logActivity } from '../lib/activity';
import { rebuildAllFts } from '../lib/fts';

const router = Router();
router.use(requireAuth);

const collectionSchema = z.object({
  name: z.string().trim().min(1, 'Collection name is required').max(60),
  description: z.string().trim().max(300).optional().default(''),
  icon: z.string().trim().max(40).optional().default('Folder'),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a hex code')
    .optional()
    .default('#8b5cf6'),
});

const updateCollectionSchema = collectionSchema.partial();

router.get(
  '/',
  asyncHandler(async (req: AuthRequest, res) => {
    const collections = await prisma.collection.findMany({
      where: { userId: req.user!.id },
      include: {
        _count: { select: { resources: { where: { isArchived: false } } } },
        resources: {
          where: { isArchived: false },
          take: 4,
          orderBy: { savedAt: 'desc' },
          select: { id: true, title: true, domain: true, favicon: true, resourceType: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    res.json({
      collections: collections.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        icon: c.icon,
        color: c.color,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        resourceCount: c._count.resources,
        previewResources: c.resources,
      })),
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req: AuthRequest, res) => {
    const collection = await prisma.collection.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
      include: {
        resources: {
          orderBy: { savedAt: 'desc' },
          include: {
            tags: { include: { tag: true } },
            collection: { select: { id: true, name: true, color: true, icon: true } },
            _count: { select: { notes: true, sourceRelationships: true, targetRelationships: true } },
          },
        },
      },
    });

    if (!collection) {
      throw new AppError('Collection not found.', 404, 'NOT_FOUND');
    }

    res.json({
      collection: {
        id: collection.id,
        name: collection.name,
        description: collection.description,
        icon: collection.icon,
        color: collection.color,
        createdAt: collection.createdAt,
        updatedAt: collection.updatedAt,
        resourceCount: collection.resources.length,
        resources: collection.resources.map((r) => ({
          ...r,
          tags: r.tags.map((rt) => rt.tag),
          connectionCount: r._count.sourceRelationships + r._count.targetRelationships,
          noteCount: r._count.notes,
        })),
      },
    });
  })
);

router.post(
  '/',
  validateBody(collectionSchema),
  asyncHandler(async (req: AuthRequest, res) => {
    const data = req.body as z.infer<typeof collectionSchema>;
    const collection = await prisma.collection.create({
      data: {
        userId: req.user!.id,
        ...data,
      },
    });

    await logActivity({
      userId: req.user!.id,
      type: 'collection_created',
      entityType: 'collection',
      entityId: collection.id,
      title: `Created collection "${collection.name}"`,
    });

    res.status(201).json({
      collection: { ...collection, resourceCount: 0, previewResources: [] },
    });
  })
);

router.put(
  '/:id',
  validateBody(updateCollectionSchema),
  asyncHandler(async (req: AuthRequest, res) => {
    const existing = await prisma.collection.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
    });
    if (!existing) {
      throw new AppError('Collection not found.', 404, 'NOT_FOUND');
    }

    const data = req.body as z.infer<typeof updateCollectionSchema>;
    const updated = await prisma.collection.update({
      where: { id: existing.id },
      data,
    });

    if (data.name && data.name !== existing.name) {
      rebuildAllFts().catch(() => {});
    }

    await logActivity({
      userId: req.user!.id,
      type: 'collection_updated',
      entityType: 'collection',
      entityId: updated.id,
      title: `Updated collection "${updated.name}"`,
    });

    res.json({ collection: updated });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req: AuthRequest, res) => {
    const existing = await prisma.collection.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
    });
    if (!existing) {
      throw new AppError('Collection not found.', 404, 'NOT_FOUND');
    }

    await prisma.collection.delete({ where: { id: existing.id } });
    await logActivity({
      userId: req.user!.id,
      type: 'collection_deleted',
      entityType: 'collection',
      entityId: existing.id,
      title: `Deleted collection "${existing.name}"`,
    });

    res.json({ message: 'Collection deleted.' });
  })
);

router.post(
  '/:id/resources',
  validateBody(z.object({ resourceId: z.string().min(1) })),
  asyncHandler(async (req: AuthRequest, res) => {
    const collection = await prisma.collection.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
    });
    if (!collection) throw new AppError('Collection not found.', 404, 'NOT_FOUND');

    const resource = await prisma.resource.findFirst({
      where: { id: req.body.resourceId, userId: req.user!.id },
    });
    if (!resource) throw new AppError('Resource not found.', 404, 'NOT_FOUND');

    await prisma.resource.update({
      where: { id: resource.id },
      data: { collectionId: collection.id },
    });

    await logActivity({
      userId: req.user!.id,
      type: 'resource_updated',
      entityType: 'resource',
      entityId: resource.id,
      title: `Added "${resource.title}" to "${collection.name}"`,
    });

    res.json({ message: 'Resource added to collection.' });
  })
);

router.delete(
  '/:id/resources/:resourceId',
  asyncHandler(async (req: AuthRequest, res) => {
    const resource = await prisma.resource.findFirst({
      where: {
        id: String(req.params.resourceId),
        userId: req.user!.id,
        collectionId: String(req.params.id),
      },
    });
    if (!resource) throw new AppError('Resource not in this collection.', 404, 'NOT_FOUND');

    await prisma.resource.update({
      where: { id: resource.id },
      data: { collectionId: null },
    });

    res.json({ message: 'Resource removed from collection.' });
  })
);

export default router;
