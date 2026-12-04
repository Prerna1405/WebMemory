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
    const type = typeof req.query.type === 'string' ? req.query.type.trim() : '';
    const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom : '';
    const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo : '';
    const limit = Math.min(200, Math.max(1, Number.parseInt(String(req.query.limit || '80'), 10) || 80));

    const where: any = { userId };
    if (type) {
      if (type === 'resources') {
        where.type = { in: ['resource_saved', 'resource_updated', 'resource_archived', 'resource_restored', 'resource_deleted', 'resource_visited'] };
      } else if (type === 'notes') {
        where.type = { in: ['note_created', 'note_updated', 'note_deleted'] };
      } else if (type === 'collections') {
        where.type = { in: ['collection_created', 'collection_updated', 'collection_deleted'] };
      } else if (type === 'relationships') {
        where.type = { in: ['relationship_added', 'relationship_removed'] };
      } else {
        where.type = type;
      }
    }

    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) {
        const d = new Date(dateFrom);
        if (!Number.isNaN(d.getTime())) where.createdAt.gte = d;
      }
      if (dateTo) {
        const d = new Date(dateTo);
        if (!Number.isNaN(d.getTime())) {
          d.setHours(23, 59, 59, 999);
          where.createdAt.lte = d;
        }
      }
    }

    const activities = await prisma.activity.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    res.json({ activities });
  })
);

export default router;
