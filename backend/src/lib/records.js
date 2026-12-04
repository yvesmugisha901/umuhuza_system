import { prisma } from '../db.js';
import { AppError, badRequest } from './errors.js';

export const roleOf = (user) => user.role.code;

// Prisma "where" that limits a record list to the caller's area.
export function recordScope(user) {
  const id = user.unit?.id ?? '-';
  switch (roleOf(user)) {
    case 'SUPER_ADMIN':
    case 'SECTOR': return {};
    case 'CELL': return { cellId: id };
    case 'VILLAGE': return { villageId: id };
    case 'ISIBO': return { isiboId: id };
    default: return { id: '-' };
  }
}

export function inScope(user, p) {
  const id = user.unit?.id;
  switch (roleOf(user)) {
    case 'SUPER_ADMIN':
    case 'SECTOR': return true;
    case 'CELL': return p.cellId === id;
    case 'VILLAGE': return p.villageId === id;
    case 'ISIBO': return p.isiboId === id;
    default: return false;
  }
}

// Same rule requirePermission applies, for read routes that have no permission code.
export const ready = (req, _res, next) => {
  if (req.user.mustChangePassword) {
    throw new AppError(403, 'PASSWORD_CHANGE_REQUIRED', 'You must change your password first');
  }
  next();
};

// Works out { cellId, villageId, isiboId } from what the form sent, and checks it is inside the caller's area.
export async function placeFor(user, input) {
  const role = roleOf(user);
  const isiboId = role === 'ISIBO' ? user.unit.id : input.isiboId || null;
  let villageId = input.villageId || null;
  let isibo = null;
  if (isiboId) {
    isibo = await prisma.adminUnit.findUnique({ where: { id: isiboId } });
    if (!isibo || isibo.type !== 'ISIBO') throw badRequest('Unknown isibo');
    villageId = isibo.parentId;
  } else if (role === 'VILLAGE') {
    villageId = user.unit.id;
  }
  const village = villageId ? await prisma.adminUnit.findUnique({ where: { id: villageId } }) : null;
  if (!village || village.type !== 'VILLAGE') throw badRequest('Choose a village');
  const place = { cellId: village.parentId, villageId: village.id, isiboId: isibo?.id ?? null };
  if (!inScope(user, place)) throw new AppError(403, 'FORBIDDEN', 'That place is outside your area');
  return place;
}

export const notFuture = (s) => {
  if (new Date(s) > new Date()) throw badRequest('Date cannot be in the future');
  return new Date(s);
};