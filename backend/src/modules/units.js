import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { unitScope, assertUnitInScope } from '../lib/scope.js';
import { AppError, badRequest, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';

const router = Router();
router.use(authenticate);

// parent.name lets the front end find a unit's parent when the parent is outside the caller's list
// (for example a village leader does not see their own cell).
const select = {
  id: true, type: true, name: true, parentId: true, isActive: true, createdAt: true,
  parent: { select: { name: true } },
};

const TYPES = ['SECTOR', 'CELL', 'VILLAGE', 'ISIBO'];

// The caller's own chain of parents (isibo -> village -> cell -> sector).
// The front end walks up this chain to show names, so it must always be in the list.
async function ancestorsOf(unit) {
  const out = [];
  let id = unit?.parentId;
  while (id) {
    const p = await prisma.adminUnit.findUnique({ where: { id }, select });
    if (!p) break;
    out.push(p);
    id = p.parentId;
  }
  return out;
}

router.get('/', requirePermission('unit.view'), async (req, res) => {
  const q = z.object({
    type: z.enum(TYPES).optional(),
    parentId: z.string().optional(),
  }).parse(req.query);
  const where = { AND: [unitScope(req.user.scope), q.type ? { type: q.type } : {}, q.parentId ? { parentId: q.parentId } : {}] };
  const data = await prisma.adminUnit.findMany({ where, select, orderBy: [{ type: 'asc' }, { name: 'asc' }] });
  // Only for the full, unfiltered list: add the parents the caller's scope would otherwise hide.
  if (!q.type && !q.parentId && req.user.unit) {
    const have = new Set(data.map((d) => d.id));
    for (const a of await ancestorsOf(req.user.unit)) if (!have.has(a.id)) data.push(a);
  }
  res.json({ data });
});

// Units that have no active user. Must be declared before '/:id'.
router.get('/coverage', requirePermission('unit.view'), async (req, res) => {
  const data = await prisma.adminUnit.findMany({
    where: { AND: [unitScope(req.user.scope), { isActive: true }, { users: { none: { status: 'ACTIVE' } } }] },
    select,
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
  });
  res.json({ data, count: data.length });
});

router.get('/:id', requirePermission('unit.view'), async (req, res) => {
  res.json({ unit: await assertUnitInScope(req.user.scope, req.params.id) });
});

// Every level has exactly one parent type; only a sector has none.
const PARENT_TYPE = { CELL: 'SECTOR', VILLAGE: 'CELL', ISIBO: 'VILLAGE' };
const createSchema = z.object({
  type: z.enum(TYPES),
  name: z.string().trim().min(2).max(80),
  parentId: z.string().nullish(),
});

router.post('/', requirePermission('unit.manage'), async (req, res) => {
  const body = createSchema.parse(req.body);
  const wantedParent = PARENT_TYPE[body.type];

  if (body.type === 'SECTOR' && req.user.role?.code !== 'SUPER_ADMIN') {
    throw new AppError(403, 'FORBIDDEN', 'Only the Super Admin can add a sector');
  }
  if (!wantedParent && body.parentId) throw badRequest('A sector has no parent');
  if (wantedParent) {
    if (!body.parentId) throw badRequest(`A ${body.type.toLowerCase()} needs a parent ${wantedParent.toLowerCase()}`);
    const parent = await assertUnitInScope(req.user.scope, body.parentId);
    if (parent.type !== wantedParent) throw badRequest(`Parent must be a ${wantedParent.toLowerCase()}`);
    if (parent.isActive === false) throw badRequest('The parent unit is deactivated');
  }

  // The same name may appear under different parents, but not twice under the same one.
  const dup = await prisma.adminUnit.findFirst({
    where: { type: body.type, parentId: body.parentId ?? null, name: { equals: body.name, mode: 'insensitive' } },
    select: { id: true },
  });
  if (dup) throw badRequest(`"${body.name}" already exists here`);

  const unit = await prisma.adminUnit.create({
    data: { type: body.type, name: body.name, parentId: body.parentId ?? null },
    select,
  });
  await audit(req, { action: 'unit.create', entity: 'AdminUnit', entityId: unit.id, after: unit });
  res.status(201).json({ unit });
});

const patchSchema = z.object({ name: z.string().trim().min(2).max(80).optional(), isActive: z.boolean().optional() });

router.patch('/:id', requirePermission('unit.manage'), async (req, res) => {
  const body = patchSchema.parse(req.body);
  const before = await assertUnitInScope(req.user.scope, req.params.id);
  if (body.isActive === false) {
    const open = await prisma.adminUnit.count({ where: { parentId: before.id, isActive: true } });
    if (open) throw badRequest('Deactivate the units below it first');
  }
  const unit = await prisma.adminUnit.update({ where: { id: before.id }, data: body, select });
  await audit(req, { action: 'unit.update', entity: 'AdminUnit', entityId: unit.id, before, after: unit });
  res.json({ unit });
});

export default router;