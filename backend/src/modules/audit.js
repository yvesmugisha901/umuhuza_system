import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { auditScope } from '../lib/scope.js';
import { paging } from '../lib/paging.js';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('audit.view'), async (req, res) => {
  const { page, pageSize, skip, take } = paging(req.query);
  const f = z.object({
    action: z.string().optional(),
    actorId: z.string().optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  }).parse(req.query);

  const where = {
    AND: [
      auditScope(req.user.scope),
      f.action ? { action: { startsWith: f.action } } : {},
      f.actorId ? { actorId: f.actorId } : {},
      f.from || f.to ? { at: { gte: f.from, lte: f.to } } : {},
    ],
  };
  const [data, total] = await Promise.all([
    prisma.auditLog.findMany({
      where, skip, take, orderBy: { at: 'desc' },
      include: { actor: { select: { id: true, fullName: true, phone: true } } },
    }),
    prisma.auditLog.count({ where }),
  ]);
  res.json({ data, page, pageSize, total });
});

export default router;
