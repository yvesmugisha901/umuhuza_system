import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { badRequest, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';

const router = Router();
router.use(authenticate);

const shape = (r) => ({
  id: r.id, code: r.code, name: r.name, unitType: r.unitType,
  permissions: r.permissions.map((p) => p.permission.code).sort(),
  userCount: r._count?.users ?? 0,
});
const include = { permissions: { include: { permission: true } }, _count: { select: { users: true } } };

router.get('/', requirePermission('role.view'), async (_req, res) => {
  const roles = await prisma.role.findMany({ include, orderBy: { code: 'asc' } });
  res.json({ data: roles.map(shape) });
});

router.get('/permissions', requirePermission('role.view'), async (_req, res) => {
  const data = await prisma.permission.findMany({ orderBy: [{ group: 'asc' }, { code: 'asc' }] });
  res.json({ data });
});

const putSchema = z.object({ permissions: z.array(z.string()) });

router.put('/:id/permissions', requirePermission('role.manage'), async (req, res) => {
  const { permissions } = putSchema.parse(req.body);
  const role = await prisma.role.findUnique({ where: { id: req.params.id }, include });
  if (!role) throw notFound('Role');
  // Guard against locking everyone out of administration.
  if (role.code === 'SUPER_ADMIN') throw badRequest('The Super Admin role cannot be edited');

  const rows = await prisma.permission.findMany({ where: { code: { in: permissions } } });
  const unknown = permissions.filter((c) => !rows.some((r) => r.code === c));
  if (unknown.length) throw badRequest('Unknown permission codes', { unknown });

  await prisma.$transaction([
    prisma.rolePermission.deleteMany({ where: { roleId: role.id } }),
    prisma.rolePermission.createMany({ data: rows.map((r) => ({ roleId: role.id, permissionId: r.id })) }),
  ]);
  const after = shape(await prisma.role.findUnique({ where: { id: role.id }, include }));
  await audit(req, {
    action: 'role.update_permissions', entity: 'Role', entityId: role.id,
    before: { permissions: shape(role).permissions }, after: { permissions: after.permissions },
  });
  res.json({ role: after });
});

export default router;
