import { prisma } from '../db.js';
import { notFound } from './errors.js';

// Scope is derived from the user's unit: Isibo ⊂ Village ⊂ Cell ⊂ Sector. Super Admin has level ALL.
// The unit must be loaded with its parents two levels deep:
//   unit: { include: { parent: { include: { parent: true } } } }
export function scopeFromUnit(unit) {
  if (!unit) return { level: 'ALL', unitId: null, sectorId: null, cellId: null, villageId: null, isiboId: null };
  if (unit.type === 'SECTOR') {
    return { level: 'SECTOR', unitId: unit.id, sectorId: unit.id, cellId: null, villageId: null, isiboId: null };
  }
  if (unit.type === 'CELL') {
    return { level: 'CELL', unitId: unit.id, sectorId: unit.parentId, cellId: unit.id, villageId: null, isiboId: null };
  }
  if (unit.type === 'VILLAGE') {
    return {
      level: 'VILLAGE',
      unitId: unit.id,
      sectorId: unit.parent?.parentId ?? null,
      cellId: unit.parentId,
      villageId: unit.id,
      isiboId: null,
    };
  }
  return {
    level: 'ISIBO',
    unitId: unit.id,
    sectorId: unit.parent?.parent?.parentId ?? null,
    cellId: unit.parent?.parentId ?? null,
    villageId: unit.parentId,
    isiboId: unit.id,
  };
}

// Filter for every business table (residents, moves, documents, ...).
// Each such record stores sectorId, cellId, villageId and isiboId, so this is one indexed column.
export function businessScope(scope) {
  switch (scope.level) {
    case 'ALL': return {};
    case 'SECTOR': return { sectorId: scope.sectorId };
    case 'CELL': return { cellId: scope.cellId };
    case 'VILLAGE': return { villageId: scope.villageId };
    default: return { isiboId: scope.isiboId };
  }
}

// Filter for AdminUnit: the user's own unit and everything below it (max 4 levels).
export function unitScope(scope) {
  if (scope.level === 'ALL') return {};
  return {
    OR: [
      { id: scope.unitId },
      { parentId: scope.unitId },
      { parent: { parentId: scope.unitId } },
      { parent: { parent: { parentId: scope.unitId } } },
    ],
  };
}

// Filter for User: users whose unit is inside the scope.
export function userScope(scope) {
  if (scope.level === 'ALL') return {};
  return { unit: unitScope(scope) };
}

// Audit rows have no isibo column. Isibo leaders have no audit permission, so they fall back to village.
export function auditScope(scope) {
  return businessScope(scope.level === 'ISIBO' ? { ...scope, level: 'VILLAGE' } : scope);
}

// Returns the unit if it is inside the caller's scope, otherwise 404
// (404 rather than 403 so out-of-scope ids are not confirmed to exist).
export async function assertUnitInScope(scope, unitId) {
  const unit = await prisma.adminUnit.findFirst({ where: { AND: [{ id: unitId }, unitScope(scope)] } });
  if (!unit) throw notFound('Unit');
  return unit;
}