import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { PERMISSIONS, ROLES, DEFAULT_MATRIX } from '../src/lib/permissions.js';

const prisma = new PrismaClient();
const DEMO_PASSWORD = 'umc12345';

// Placeholder names: replace with the real cells and villages of the sector.
const CELLS = {
  Ruhango: ['Murambi', 'Rugunga', 'Ubumwe', 'Isangano', 'Rukiri', 'Kabeza', 'Amahoro'],
  Musezero: ['Gasharu', 'Rebero', 'Nyarurama', 'Kigarama', 'Umucyo', 'Intwari', 'Urugwiro'],
};

async function unit(type, name, parentId) {
  const found = await prisma.adminUnit.findFirst({ where: { type, name, parentId } });
  return found ?? prisma.adminUnit.create({ data: { type, name, parentId } });
}

async function main() {
  // Permissions and roles
  for (const [code, label, group] of PERMISSIONS) {
    await prisma.permission.upsert({ where: { code }, update: { label, group }, create: { code, label, group } });
  }
  for (const r of ROLES) {
    const role = await prisma.role.upsert({
      where: { code: r.code }, update: { name: r.name, unitType: r.unitType }, create: r,
    });
    // Only seed the default matrix on first run so edits made on the Roles screen survive re-seeding.
    const existing = await prisma.rolePermission.count({ where: { roleId: role.id } });
    if (existing === 0) {
      const perms = await prisma.permission.findMany({ where: { code: { in: DEFAULT_MATRIX[r.code] } } });
      await prisma.rolePermission.createMany({ data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })) });
    }
  }

  // Units: 1 sector, 2 cells, 14 villages
  const sector = await unit('SECTOR', 'Gisozi', null);
  const cells = {};
  const villages = {};
  for (const [cellName, vNames] of Object.entries(CELLS)) {
    cells[cellName] = await unit('CELL', cellName, sector.id);
    for (const v of vNames) villages[v] = await unit('VILLAGE', v, cells[cellName].id);
  }

  // Users (demo password for all; change before any real deployment)
  const roles = Object.fromEntries((await prisma.role.findMany()).map((r) => [r.code, r.id]));
  const hash = await argon2.hash(DEMO_PASSWORD);
  const users = [
    ['0788000001', 'Super Admin', 'SUPER_ADMIN', null],
    ['0788000002', 'Sector Officer Gisozi', 'SECTOR', sector.id],
    ['0788000003', 'Cell Officer Ruhango', 'CELL', cells.Ruhango.id],
    ['0788000004', 'Village Leader Murambi', 'VILLAGE', villages.Murambi.id],
    // Extra accounts so the scope-leak tests have a second village and a second cell
    ['0788000005', 'Village Leader Rugunga', 'VILLAGE', villages.Rugunga.id],
    ['0788000006', 'Cell Officer Musezero', 'CELL', cells.Musezero.id],
  ];
  for (const [phone, fullName, roleCode, unitId] of users) {
    await prisma.user.upsert({
      where: { phone },
      update: {},
      create: { phone, fullName, roleId: roles[roleCode], unitId, passwordHash: hash, mustChangePassword: false },
    });
  }
  console.log('Seed complete: 1 sector, 2 cells, 14 villages, 6 users, password', DEMO_PASSWORD);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
