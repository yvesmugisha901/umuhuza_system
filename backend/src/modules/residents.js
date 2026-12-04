import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { AppError, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { ready, recordScope, placeFor, notFuture, roleOf } from '../lib/records.js';

const router = Router();
router.use(authenticate, ready);

// 2 = full ID number, 1 = last 4 digits only, 0 = hidden (same table as the screens)
const NID_LEVEL = { SUPER_ADMIN: 2, VILLAGE: 2, ISIBO: 2, CELL: 1, SECTOR: 0 };
const shape = (user) => (r) => {
  const l = NID_LEVEL[roleOf(user)] ?? 0;
  return { ...r, nid: !r.nid || l === 0 ? '' : l === 2 ? r.nid : '************' + r.nid.slice(-4) };
};

const find = async (req) => {
  const r = await prisma.resident.findFirst({ where: { AND: [{ id: req.params.id }, recordScope(req.user)] } });
  if (!r || r.status === 'DELETED') throw notFound('Resident not found');
  return r;
};

router.get('/', async (req, res) => {
  const data = await prisma.resident.findMany({
    where: { AND: [recordScope(req.user), { status: { not: 'DELETED' } }] },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ data: data.map(shape(req.user)) });
});

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const createSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  nid: z.string().regex(/^\d{16}$/, 'ID number must be 16 digits').nullish(),
  phone: z.string().trim().max(20).nullish(),
  dob: day.nullish(),
  sex: z.enum(['F', 'M']).nullish(),
  marital: z.string().trim().max(30).nullish(),
  household: z.string().trim().max(120).nullish(),
  villageId: z.string().nullish(),
  isiboId: z.string().nullish(),
});

router.post('/', requirePermission('resident.create'), async (req, res) => {
  const b = createSchema.parse(req.body);
  const place = await placeFor(req.user, b);
  const dob = b.dob ? notFuture(b.dob) : null;
  if (b.nid && (await prisma.resident.findUnique({ where: { nid: b.nid } }))) {
    throw new AppError(409, 'DUPLICATE', 'This ID number is already registered');
  }
  const dup = await prisma.resident.findFirst({
    where: { status: { not: 'DELETED' }, fullName: { equals: b.fullName, mode: 'insensitive' }, dob, villageId: place.villageId },
  });
  if (dup) throw new AppError(409, 'DUPLICATE', `Already registered: ${dup.fullName}`);
  const r = await prisma.resident.create({
    data: {
      fullName: b.fullName, nid: b.nid ?? null, phone: b.phone ?? null, dob, sex: b.sex ?? null,
      marital: b.marital ?? null, household: b.household ?? null, ...place, createdById: req.user.id,
    },
  });
  await audit(req, { action: 'resident.create', entity: 'Resident', entityId: r.id, after: { fullName: r.fullName, ...place } });
  res.status(201).json({ resident: shape(req.user)(r) });
});

const patchSchema = z.object({ phone: z.string().trim().max(20).nullish(), household: z.string().trim().max(120).nullish() });

router.patch('/:id', requirePermission('resident.update'), async (req, res) => {
  const b = patchSchema.parse(req.body);
  const before = await find(req);
  const r = await prisma.resident.update({ where: { id: before.id }, data: { phone: b.phone ?? null, household: b.household ?? null } });
  await audit(req, { action: 'resident.update', entity: 'Resident', entityId: r.id, before: { phone: before.phone, household: before.household }, after: { phone: r.phone, household: r.household } });
  res.json({ resident: shape(req.user)(r) });
});

// Isibo and village leaders cannot delete: they ask, the sector approves.
router.post('/:id/delete-request', requirePermission('resident.delete_request'), async (req, res) => {
  const r = await find(req);
  await prisma.resident.update({ where: { id: r.id }, data: { deleteRequested: true } });
  await audit(req, { action: 'resident.delete_request', entity: 'Resident', entityId: r.id });
  res.json({ ok: true });
});

router.post('/:id/delete', requirePermission('resident.delete_approve'), async (req, res) => {
  const r = await find(req);
  await prisma.resident.update({ where: { id: r.id }, data: { status: 'DELETED', deleteRequested: false } });
  await audit(req, { action: 'resident.delete', entity: 'Resident', entityId: r.id, before: { fullName: r.fullName } });
  res.json({ ok: true });
});

export default router;