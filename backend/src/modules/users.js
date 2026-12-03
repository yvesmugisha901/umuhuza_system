import { Router } from 'express';
import { z } from 'zod';
import argon2 from 'argon2';
import { prisma } from '../db.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { userScope, assertUnitInScope } from '../lib/scope.js';
import { paging } from '../lib/paging.js';
import { tempPassword } from '../lib/tokens.js';
import { AppError, badRequest, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';

const router = Router();
router.use(authenticate);

const select = {
  id: true, fullName: true, phone: true, email: true, status: true,
  mustChangePassword: true, lastLoginAt: true, createdAt: true,
  role: { select: { code: true, name: true } },
  unit: { select: { id: true, type: true, name: true, parentId: true } },
};

// 404 (not 403) for users outside the caller's scope.
async function findInScope(req, id) {
  const user = await prisma.user.findFirst({ where: { AND: [{ id }, userScope(req.user.scope)] }, select });
  if (!user) throw notFound('User');
  return user;
}

router.get('/', requirePermission('user.view'), async (req, res) => {
  const { page, pageSize, skip, take } = paging(req.query);
  const f = z.object({
    q: z.string().trim().optional(),
    status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
    role: z.string().optional(),
    unitId: z.string().optional(),
  }).parse(req.query);

  const where = {
    AND: [
      userScope(req.user.scope),
      f.status ? { status: f.status } : {},
      f.role ? { role: { code: f.role } } : {},
      f.unitId ? { unitId: f.unitId } : {},
      f.q ? { OR: [{ fullName: { contains: f.q, mode: 'insensitive' } }, { phone: { contains: f.q } }] } : {},
    ],
  };
  const [data, total] = await Promise.all([
    prisma.user.findMany({ where, select, skip, take, orderBy: { createdAt: 'desc' } }),
    prisma.user.count({ where }),
  ]);
  res.json({ data, page, pageSize, total });
});

router.get('/:id', requirePermission('user.view'), async (req, res) => {
  res.json({ user: await findInScope(req, req.params.id) });
});

const phone = z.string().trim().regex(/^[0-9+]{9,15}$/, 'Enter a valid phone number');
const createSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone,
  email: z.string().trim().email().nullish(),
  roleCode: z.string(),
  unitId: z.string().nullish(),
  password: z.string().min(8).max(128).optional(),
});

router.post('/', requirePermission('user.create'), async (req, res) => {
  const body = createSchema.parse(req.body);
  const role = await prisma.role.findUnique({ where: { code: body.roleCode } });
  if (!role) throw badRequest('Unknown role');

  let unit = null;
  if (role.unitType) {
    if (!body.unitId) throw badRequest(`${role.name} must be assigned to a ${role.unitType.toLowerCase()}`);
    unit = await assertUnitInScope(req.user.scope, body.unitId);
    if (unit.type !== role.unitType) throw badRequest(`${role.name} must be assigned to a ${role.unitType.toLowerCase()}`);
    if (!unit.isActive) throw badRequest('That unit is inactive');
  } else if (body.unitId) {
    throw badRequest(`${role.name} is not tied to a unit`);
  }

  const password = body.password ?? tempPassword();
  const user = await prisma.user.create({
    data: {
      fullName: body.fullName, phone: body.phone, email: body.email ?? null,
      roleId: role.id, unitId: unit?.id ?? null,
      passwordHash: await argon2.hash(password), mustChangePassword: true,
    },
    select,
  });
  await audit(req, { action: 'user.create', entity: 'User', entityId: user.id, after: user });
  // The temporary password is shown once, to the admin who created the account.
  res.status(201).json({ user, temporaryPassword: password });
});

const patchSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  phone: phone.optional(),
  email: z.string().trim().email().nullable().optional(),
});

router.patch('/:id', requirePermission('user.update'), async (req, res) => {
  const body = patchSchema.parse(req.body);
  const before = await findInScope(req, req.params.id);
  const user = await prisma.user.update({ where: { id: before.id }, data: body, select });
  await audit(req, { action: 'user.update', entity: 'User', entityId: user.id, before, after: user });
  res.json({ user });
});

const suspendSchema = z.object({ suspended: z.boolean().default(true) });

router.post('/:id/suspend', requirePermission('user.suspend'), async (req, res) => {
  const { suspended } = suspendSchema.parse(req.body ?? {});
  const before = await findInScope(req, req.params.id);
  if (before.id === req.user.id) throw badRequest('You cannot suspend your own account');
  const user = await prisma.user.update({
    where: { id: before.id }, data: { status: suspended ? 'SUSPENDED' : 'ACTIVE' }, select,
  });
  if (suspended) {
    await prisma.session.updateMany({ where: { userId: before.id, revokedAt: null }, data: { revokedAt: new Date() } });
  }
  await audit(req, { action: suspended ? 'user.suspend' : 'user.activate', entity: 'User', entityId: user.id, before, after: user });
  res.json({ user });
});

// Super Admin: any user. Sector/cell officers: only users in units strictly below their own.
router.post('/:id/reset-password', requirePermission('user.reset_password'), async (req, res) => {
  const target = await findInScope(req, req.params.id);
  const { scope } = req.user;
  if (target.id === req.user.id) throw badRequest('Use change password for your own account');
  if (scope.level !== 'ALL' && target.unit?.id === scope.unitId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only reset passwords for users in units below yours');
  }
  const password = tempPassword();
  await prisma.user.update({
    where: { id: target.id },
    data: { passwordHash: await argon2.hash(password), mustChangePassword: true, failedAttempts: 0, lockedUntil: null },
  });
  await prisma.session.updateMany({ where: { userId: target.id, revokedAt: null }, data: { revokedAt: new Date() } });
  await audit(req, { action: 'user.reset_password', entity: 'User', entityId: target.id });
  res.json({ temporaryPassword: password });
});

export default router;
