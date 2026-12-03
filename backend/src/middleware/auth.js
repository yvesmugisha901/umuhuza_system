import { prisma } from '../db.js';
import { AppError, unauthorized } from '../lib/errors.js';
import { verifyAccess } from '../lib/tokens.js';
import { scopeFromUnit } from '../lib/scope.js';

const include = {
  unit: { include: { parent: { include: { parent: true } } } },
  role: { include: { permissions: { include: { permission: true } } } },
};

export function shapeUser(u) {
  return {
    id: u.id,
    fullName: u.fullName,
    phone: u.phone,
    email: u.email,
    status: u.status,
    mustChangePassword: u.mustChangePassword,
    role: { code: u.role.code, name: u.role.name },
    unit: u.unit ? { id: u.unit.id, type: u.unit.type, name: u.unit.name, parentId: u.unit.parentId } : null,
    scope: scopeFromUnit(u.unit),
    permissions: u.role.permissions.map((rp) => rp.permission.code).sort(),
  };
}

export async function loadUser(id) {
  const u = await prisma.user.findUnique({ where: { id }, include });
  return u ? shapeUser(u) : null;
}

// Reads the access token from the httpOnly cookie (or a Bearer header for tools/tests),
// reloads the user on every request so suspension and permission edits apply immediately.
export async function authenticate(req, _res, next) {
  const token = req.cookies?.umc_at || (req.get('authorization') || '').replace(/^Bearer /, '');
  if (!token) throw unauthorized();
  let payload;
  try {
    payload = verifyAccess(token);
  } catch {
    throw unauthorized('Session expired');
  }
  const user = await loadUser(payload.sub);
  if (!user || user.status !== 'ACTIVE') throw unauthorized();
  req.user = user;
  next();
}

export const requirePermission = (...codes) => (req, _res, next) => {
  if (req.user.mustChangePassword) {
    throw new AppError(403, 'PASSWORD_CHANGE_REQUIRED', 'You must change your password first');
  }
  const missing = codes.filter((c) => !req.user.permissions.includes(c));
  if (missing.length) throw new AppError(403, 'FORBIDDEN', 'You are not allowed to do this', { missing });
  next();
};
