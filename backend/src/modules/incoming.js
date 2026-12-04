import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { badRequest, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { ready, recordScope, placeFor, notFuture } from '../lib/records.js';

const router = Router();
router.use(authenticate, ready);

router.get('/', async (req, res) => {
  const data = await prisma.incomingRecord.findMany({ where: recordScope(req.user), orderBy: { createdAt: 'desc' } });
  res.json({ data });
});

const schema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(20).nullish(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  fromPlace: z.string().trim().max(160).nullish(),
  reason: z.string().trim().max(120).nullish(),
  villageId: z.string().nullish(),
  isiboId: z.string().nullish(),
});

router.post('/', requirePermission('move.create'), async (req, res) => {
  const b = schema.parse(req.body);
  const place = await placeFor(req.user, b);
  const i = await prisma.incomingRecord.create({
    data: { fullName: b.fullName, phone: b.phone ?? null, date: notFuture(b.date), fromPlace: b.fromPlace ?? null, reason: b.reason ?? null, ...place, createdById: req.user.id },
  });
  await audit(req, { action: 'incoming.create', entity: 'IncomingRecord', entityId: i.id, after: { fullName: i.fullName, ...place } });
  res.status(201).json({ incoming: i });
});

const decideSchema = z.object({ status: z.enum(['VERIFIED', 'REJECTED']), note: z.string().trim().max(500).nullish() });

router.post('/:id/decide', requirePermission('incoming.verify'), async (req, res) => {
  const b = decideSchema.parse(req.body);
  if (b.status === 'REJECTED' && !b.note) throw badRequest('A reason is required to reject');
  const before = await prisma.incomingRecord.findFirst({ where: { AND: [{ id: req.params.id }, recordScope(req.user)] } });
  if (!before) throw notFound('Record not found');
  if (before.status !== 'SUBMITTED') throw badRequest('Already decided');
  const i = await prisma.incomingRecord.update({ where: { id: before.id }, data: { status: b.status, note: b.note ?? null } });
  await audit(req, { action: 'incoming.' + b.status.toLowerCase(), entity: 'IncomingRecord', entityId: i.id, before: { status: before.status }, after: { status: i.status } });
  res.json({ incoming: i });
});

export default router;