import { prisma } from '../db.js';
import { notFound } from './errors.js';

// Scope is derived from the user's unit: Village ⊂ Cell ⊂ Sector. Super Admin has level ALL.
export function scopeFromUnit(unit) {
  if (!unit) return { level: 'ALL', unitId: null, sectorId: null, cellId: null, villageId: null };
  if (unit.type === 'SECTOR') {
    return { level: 'SECTOR', unitId: unit.id, sectorId: unit.id, cellId: null, villageId: null };
  }
  if (unit.type === 'CELL') {
    return { level: 'CELL', unitId: unit.id, sectorId: unit.parentId, cellId: unit.id, villageId: null };
  }
  return {
    level: 'VILLAGE',
    unitId: unit.id,
    sectorId: unit.parent?.parentId ?? null,
    cellId: unit.parentId,
    villageId: unit.id,
  };
}

// Filter for every business table (residents, moves, documents, ...).
// Each such record stores sectorId, cellId and villageId, so this is one indexed column.
export function businessScope(scope) {
  switch (scope.level) {
    case 'ALL': return {};
    case 'SECTOR': return { sectorId: scope.sectorId };
    case 'CELL': return { cellId: scope.cellId };
    default: return { villageId: scope.villageId };
  }
}

// Filter for AdminUnit: the user's own unit and everything below it (max 3 levels).
export function unitScope(scope) {
  if (scope.level === 'ALL') return {};
  return {
    OR: [
      { id: scope.unitId },
      { parentId: scope.unitId },
      { parent: { parentId: scope.unitId } },
    ],
  };
}

// Filter for User: users whose unit is inside the scope.
export function userScope(scope) {
  if (scope.level === 'ALL') return {};
  return { unit: unitScope(scope) };
}

// Audit rows carry the actor's scope ids.
export function auditScope(scope) {
  return businessScope(scope);
}

// Returns the unit if it is inside the caller's scope, otherwise 404
// (404 rather than 403 so out-of-scope ids are not confirmed to exist).
export async function assertUnitInScope(scope, unitId) {
  const unit = await prisma.adminUnit.findFirst({ where: { AND: [{ id: unitId }, unitScope(scope)] } });
  if (!unit) throw notFound('Unit');
  return unit;
}
