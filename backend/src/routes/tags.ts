import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AppError, asyncHandler } from '../lib/errors';
import { requireAuth, type AuthRequest } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();
router.use(requireAuth);

const createTagSchema = z.object({
  name: z.string().trim().min(1).max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().default('#6366f1'),
});

router.get(
  '/',
  asyncHandler(async (req: AuthRequest, res) => {
    const tags = await prisma.tag.findMany({
      where: { userId: req.user!.id },
      include: { _count: { select: { resources: true } } },
      orderBy: { name: 'asc' },
    });

    res.json({
      tags: tags.map((t) => ({
        id: t.id,
        name: t.name,
        color: t.color,
        resourceCount: t._count.resources,
        createdAt: t.createdAt,
      })),
    });
  })
);

router.post(
  '/',
  validateBody(createTagSchema),
  asyncHandler(async (req: AuthRequest, res) => {
    const { name, color } = req.body as z.infer<typeof createTagSchema>;
    const normalized = name.toLowerCase();
    const tag = await prisma.tag.upsert({
      where: { userId_name: { userId: req.user!.id, name: normalized } },
      create: { userId: req.user!.id, name: normalized, color },
      update: { color },
    });
    res.status(201).json({ tag });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req: AuthRequest, res) => {
    const existing = await prisma.tag.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
    });
    if (!existing) throw new AppError('Tag not found.', 404, 'NOT_FOUND');
    await prisma.tag.delete({ where: { id: existing.id } });
    res.json({ message: 'Tag deleted.' });
  })
);

export default router;
