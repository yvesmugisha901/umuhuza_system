import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { audit } from '../lib/audit.js';
import { ready, recordScope, placeFor, notFuture } from '../lib/records.js';

const router = Router();
router.use(authenticate, ready);

router.get('/', async (req, res) => {
  const data = await prisma.moveRecord.findMany({ where: recordScope(req.user), orderBy: { createdAt: 'desc' } });
  res.json({ data });
});

const schema = z.object({
  fullName: z.string().trim().min(2).max(120),
  type: z.enum(['IN', 'OUT']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  place: z.string().trim().max(160).nullish(),
  villageId: z.string().nullish(),
  isiboId: z.string().nullish(),
});

router.post('/', requirePermission('move.create'), async (req, res) => {
  const b = schema.parse(req.body);
  const place = await placeFor(req.user, b);
  const m = await prisma.moveRecord.create({
    data: { fullName: b.fullName, type: b.type, date: notFuture(b.date), place: b.place ?? null, ...place, createdById: req.user.id },
  });
  if (b.type === 'OUT') {
    await prisma.resident.updateMany({
      where: { villageId: place.villageId, status: 'ACTIVE', fullName: { equals: b.fullName, mode: 'insensitive' } },
      data: { status: 'MOVED_OUT' },
    });
  }
  await audit(req, { action: 'move.create', entity: 'MoveRecord', entityId: m.id, after: { type: m.type, ...place } });
  res.status(201).json({ move: m });
});

export default router;