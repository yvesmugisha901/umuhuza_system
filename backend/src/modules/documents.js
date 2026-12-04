import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { AppError, badRequest, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { ready, recordScope, roleOf } from '../lib/records.js';

const router = Router();
router.use(authenticate, ready);

// Same rules as frontend/src/lib/docflow.js:
//   VILLAGE-issued: village issues it
//   CELL-issued:    cell issues it
//   SECTOR-issued:  cell verifies, then sector issues it
const include = { events: { orderBy: { at: 'asc' } } };
const waitingAt = (d) =>
  d.status === 'SUBMITTED' ? (d.issuer === 'VILLAGE' ? 'VILLAGE' : 'CELL')
    : d.status === 'CELL_VERIFIED' ? 'SECTOR' : null;
// The permission each level needs to act on a request.
const PERM = { VILLAGE: 'document.create', CELL: 'document.verify', SECTOR: 'document.approve' };

const mine = async (req) => {
  const d = await prisma.documentRequest.findFirst({ where: { AND: [{ id: req.params.id }, recordScope(req.user)] }, include });
  if (!d) throw notFound('Request not found');
  return d;
};

// The caller must be the level the request is waiting at, with that level's permission.
const myTurn = async (req) => {
  const d = await mine(req), role = roleOf(req.user);
  if (waitingAt(d) !== role || !req.user.permissions.includes(PERM[role])) {
    throw new AppError(403, 'FORBIDDEN', 'This request is not waiting for you');
  }
  return { d, role };
};

router.get('/', async (req, res) => {
  const data = await prisma.documentRequest.findMany({ where: recordScope(req.user), include, orderBy: { createdAt: 'desc' } });
  res.json({ data });
});

const createSchema = z.object({
  residentId: z.string().min(1),
  type: z.string().trim().min(2).max(120),
  issuer: z.enum(['VILLAGE', 'CELL', 'SECTOR']).default('SECTOR'),
});

const newRef = () => `UMC-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

router.post('/', requirePermission('document.create'), async (req, res) => {
  const b = createSchema.parse(req.body);
  const r = await prisma.resident.findFirst({ where: { AND: [{ id: b.residentId }, { status: 'ACTIVE' }, recordScope(req.user)] } });
  if (!r) throw badRequest('Resident not found in your area');
  const d = await prisma.documentRequest.create({
    data: {
      ref: newRef(), type: b.type, issuer: b.issuer, residentId: r.id, residentName: r.fullName,
      cellId: r.cellId, villageId: r.villageId, isiboId: r.isiboId, createdById: req.user.id,
      events: { create: { action: 'Cyasabwe', level: roleOf(req.user), byId: req.user.id } },
    },
    include,
  });
  await audit(req, { action: 'document.create', entity: 'DocumentRequest', entityId: d.id, after: { ref: d.ref, type: d.type, issuer: d.issuer } });
  res.status(201).json({ document: d });
});

// The level whose turn it is verifies the request, or issues it if that level is the issuer.
router.post('/:id/advance', async (req, res) => {
  const { d, role } = await myTurn(req);
  const to = d.issuer === role ? 'ISSUED' : 'CELL_VERIFIED';
  const u = await prisma.documentRequest.update({
    where: { id: d.id },
    data: { status: to, events: { create: { action: to === 'ISSUED' ? 'Cyatanzwe' : 'Cyagenzuwe', level: role, byId: req.user.id } } },
    include,
  });
  await audit(req, { action: 'document.' + (to === 'ISSUED' ? 'issue' : 'verify'), entity: 'DocumentRequest', entityId: d.id, before: { status: d.status }, after: { status: to } });
  res.json({ document: u });
});

const rejectSchema = z.object({ note: z.string().trim().min(3).max(500) });

router.post('/:id/reject', async (req, res) => {
  const { note } = rejectSchema.parse(req.body ?? {});
  const { d, role } = await myTurn(req);
  const u = await prisma.documentRequest.update({
    where: { id: d.id },
    data: { status: 'REJECTED', note, events: { create: { action: 'Cyanzwe', level: role, note, byId: req.user.id } } },
    include,
  });
  await audit(req, { action: 'document.reject', entity: 'DocumentRequest', entityId: d.id, before: { status: d.status }, after: { status: 'REJECTED' } });
  res.json({ document: u });
});

export default router;