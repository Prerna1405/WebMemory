import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AppError, asyncHandler } from '../lib/errors';
import { requireAuth, type AuthRequest } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { logActivity } from '../lib/activity';
import { removeNoteFts, searchNoteIdsFts, syncNoteFts } from '../lib/fts';

const router = Router();
router.use(requireAuth);

const createNoteSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  content: z.string().max(50000).optional().default(''),
  highlights: z.string().max(10000).optional().default(''),
  keyPoints: z.string().max(10000).optional().default(''),
  tags: z.string().max(500).optional().default(''),
  resourceId: z.string().nullable().optional(),
  isPinned: z.boolean().optional().default(false),
});

const updateNoteSchema = createNoteSchema.partial();

router.get(
  '/',
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const scope = typeof req.query.scope === 'string' ? req.query.scope : 'all'; // all | standalone | linked
    const resourceId = typeof req.query.resourceId === 'string' ? req.query.resourceId : '';

    const where: any = { userId };
    if (scope === 'standalone') where.resourceId = null;
    else if (scope === 'linked') where.resourceId = { not: null };
    if (resourceId) where.resourceId = resourceId;

    if (q) {
      const ftsIds = await searchNoteIdsFts(userId, q, 100);
      if (ftsIds.length > 0) {
        where.id = { in: ftsIds };
      } else {
        where.OR = [
          { title: { contains: q } },
          { content: { contains: q } },
          { keyPoints: { contains: q } },
          { tags: { contains: q } },
        ];
      }
    }

    const notes = await prisma.note.findMany({
      where,
      include: {
        resource: { select: { id: true, title: true, domain: true, favicon: true, url: true } },
        sourceLinks: {
          include: { targetNote: { select: { id: true, title: true } } },
        },
        targetLinks: {
          include: { sourceNote: { select: { id: true, title: true } } },
        },
      },
      orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
    });

    res.json({
      notes: notes.map((n) => ({
        ...n,
        linkedNotes: [
          ...n.sourceLinks.map((l) => ({ linkId: l.id, direction: 'outgoing', label: l.label, note: l.targetNote })),
          ...n.targetLinks.map((l) => ({ linkId: l.id, direction: 'incoming', label: l.label, note: l.sourceNote })),
        ],
      })),
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req: AuthRequest, res) => {
    const note = await prisma.note.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
      include: {
        resource: { select: { id: true, title: true, domain: true, favicon: true, url: true } },
        sourceLinks: { include: { targetNote: { select: { id: true, title: true } } } },
        targetLinks: { include: { sourceNote: { select: { id: true, title: true } } } },
      },
    });
    if (!note) throw new AppError('Note not found.', 404, 'NOT_FOUND');
    res.json({ note });
  })
);

router.post(
  '/',
  validateBody(createNoteSchema),
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const data = req.body as z.infer<typeof createNoteSchema>;

    if (data.resourceId) {
      const resource = await prisma.resource.findFirst({
        where: { id: data.resourceId, userId },
        select: { id: true },
      });
      if (!resource) throw new AppError('Linked resource not found.', 404, 'NOT_FOUND');
    }

    const note = await prisma.note.create({
      data: {
        userId,
        title: data.title,
        content: data.content,
        highlights: data.highlights,
        keyPoints: data.keyPoints,
        tags: data.tags,
        resourceId: data.resourceId || null,
        isPinned: data.isPinned ?? false,
      },
      include: {
        resource: { select: { id: true, title: true, domain: true, favicon: true, url: true } },
      },
    });

    await syncNoteFts(note.id);
    await logActivity({
      userId,
      type: 'note_created',
      entityType: 'note',
      entityId: note.id,
      title: `Created note "${note.title}"`,
    });

    res.status(201).json({ note: { ...note, linkedNotes: [] } });
  })
);

router.put(
  '/:id',
  validateBody(updateNoteSchema),
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const existing = await prisma.note.findFirst({ where: { id: String(req.params.id), userId } });
    if (!existing) throw new AppError('Note not found.', 404, 'NOT_FOUND');

    const data = req.body as z.infer<typeof updateNoteSchema>;
    if (data.resourceId) {
      const resource = await prisma.resource.findFirst({
        where: { id: data.resourceId, userId },
        select: { id: true },
      });
      if (!resource) throw new AppError('Linked resource not found.', 404, 'NOT_FOUND');
    }

    const updated = await prisma.note.update({
      where: { id: existing.id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.content !== undefined ? { content: data.content } : {}),
        ...(data.highlights !== undefined ? { highlights: data.highlights } : {}),
        ...(data.keyPoints !== undefined ? { keyPoints: data.keyPoints } : {}),
        ...(data.tags !== undefined ? { tags: data.tags } : {}),
        ...(data.isPinned !== undefined ? { isPinned: data.isPinned } : {}),
        ...(data.resourceId !== undefined ? { resourceId: data.resourceId || null } : {}),
      },
      include: {
        resource: { select: { id: true, title: true, domain: true, favicon: true, url: true } },
      },
    });

    await syncNoteFts(updated.id);
    await logActivity({
      userId,
      type: 'note_updated',
      entityType: 'note',
      entityId: updated.id,
      title: `Updated note "${updated.title}"`,
    });

    res.json({ note: updated });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const existing = await prisma.note.findFirst({ where: { id: String(req.params.id), userId } });
    if (!existing) throw new AppError('Note not found.', 404, 'NOT_FOUND');

    await prisma.note.delete({ where: { id: existing.id } });
    await removeNoteFts(existing.id);

    await logActivity({
      userId,
      type: 'note_deleted',
      entityType: 'note',
      entityId: existing.id,
      title: `Deleted note "${existing.title}"`,
    });

    res.json({ message: 'Note deleted.' });
  })
);

// POST /api/notes/:id/links — Link two notes together
router.post(
  '/:id/links',
  validateBody(z.object({ targetNoteId: z.string().min(1), label: z.string().trim().max(40).optional().default('related') })),
  asyncHandler(async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const { targetNoteId, label } = req.body;
    if (String(req.params.id) === targetNoteId) {
      throw new AppError('Cannot link a note to itself.', 400, 'SELF_LINK');
    }

    const [source, target] = await Promise.all([
      prisma.note.findFirst({ where: { id: String(req.params.id), userId } }),
      prisma.note.findFirst({ where: { id: targetNoteId, userId } }),
    ]);
    if (!source || !target) throw new AppError('One or both notes were not found.', 404, 'NOT_FOUND');

    const link = await prisma.noteLink.upsert({
      where: { sourceNoteId_targetNoteId: { sourceNoteId: source.id, targetNoteId: target.id } },
      create: { userId, sourceNoteId: source.id, targetNoteId: target.id, label },
      update: { label },
    });

    res.status(201).json({ link });
  })
);

router.delete(
  '/links/:linkId',
  asyncHandler(async (req: AuthRequest, res) => {
    const existing = await prisma.noteLink.findFirst({
      where: { id: String(req.params.linkId), userId: req.user!.id },
    });
    if (!existing) throw new AppError('Note link not found.', 404, 'NOT_FOUND');
    await prisma.noteLink.delete({ where: { id: existing.id } });
    res.json({ message: 'Note link removed.' });
  })
);

export default router;
