// Units: 1 sector, 2 cells, 14 villages, 42 isibos (3 per village).
// Accounts: 5 officers + 11 village leaders + 42 isibo leaders = 58 users.
import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { PERMISSIONS, ROLES, DEFAULT_MATRIX } from '../src/lib/permissions.js';

const prisma = new PrismaClient();
const DEMO_PASSWORD = 'umc12345';

// Unit names must match the front end exactly: it links its pages to units by name.
const CELLS = {
  Ruhango: ['Murambi', 'Kumukenke', 'Kanyinya', 'Rukeri', 'Umurava', 'Ntora'],
  Musezero: ['Amarembo', 'Amajyambere', 'Kagara', 'Rwinyana', 'Byimana', 'Gasave', 'Gasharu', 'Nyakariba'],
};
// Villages that deliberately have NO leader yet, so the "units without a user" warning has something to show.
const NO_LEADER = ['Murambi', 'Ntora', 'Gasharu'];
const ISIBOS_PER_VILLAGE = 3;

async function unit(type, name, parentId) {
  const found = await prisma.adminUnit.findFirst({ where: { type, name, parentId } });
  return found ?? prisma.adminUnit.create({ data: { type, name, parentId } });
}

async function main() {
  // 1. Permissions and roles
  for (const [code, label, group] of PERMISSIONS) {
    await prisma.permission.upsert({ where: { code }, update: { label, group }, create: { code, label, group } });
  }
  for (const r of ROLES) {
    const role = await prisma.role.upsert({
      where: { code: r.code }, update: { name: r.name, unitType: r.unitType }, create: r,
    });
    // Seed the default matrix only on first run, so edits made on the Roles screen survive re-seeding.
    const existing = await prisma.rolePermission.count({ where: { roleId: role.id } });
    if (existing === 0) {
      const perms = await prisma.permission.findMany({ where: { code: { in: DEFAULT_MATRIX[r.code] } } });
      await prisma.rolePermission.createMany({ data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })) });
    }
  }

  // 2. Units: 1 sector, 2 cells, 14 villages, 42 isibos
  const sector = await unit('SECTOR', 'Gisozi', null);
  const cells = {};
  const villages = {};
  for (const [cellName, vNames] of Object.entries(CELLS)) {
    cells[cellName] = await unit('CELL', cellName, sector.id);
    for (const v of vNames) villages[v] = await unit('VILLAGE', v, cells[cellName].id);
  }
  const isibos = [];
  for (const v of Object.values(CELLS).flat()) {
    for (let k = 1; k <= ISIBOS_PER_VILLAGE; k++) {
      isibos.push({ village: v, name: `Isibo ${k}`, unit: await unit('ISIBO', `Isibo ${k}`, villages[v].id) });
    }
  }

  // 3. Users: [phone, full name, role code, unit id]
  const users = [
    ['0788000001', 'Super Admin', 'SUPER_ADMIN', null],
    ['0788000002', 'Sector Officer', 'SECTOR', sector.id],
    ['0788000003', 'Cell Officer', 'CELL', cells.Ruhango.id],
    ['0788000004', 'Village Leader', 'VILLAGE', villages.Murambi.id],
    ['0788000005', 'Cell Officer Musezero', 'CELL', cells.Musezero.id],
  ];
  // One leader for every other village. Phone numbers use the same formula as the front end:
  // '07881' + (10000 + index * 137)  ->  0788110000, 0788110137, 0788110274 ...
  Object.values(CELLS).flat()
    .filter((v) => !NO_LEADER.includes(v))
    .forEach((v, i) => users.push([`07881${String(10000 + i * 137).slice(0, 5)}`, `Umuyobozi w’i ${v}`, 'VILLAGE', villages[v].id]));
  // One leader for every isibo: 0788210000 (Murambi, Isibo 1) ... 0788210041 (Nyakariba, Isibo 3).
  isibos.forEach((s, n) => users.push([`07882${10000 + n}`, `Umukuru w’${s.name} · ${s.village}`, 'ISIBO', s.unit.id]));

  const roles = Object.fromEntries((await prisma.role.findMany()).map((r) => [r.code, r.id]));
  const hash = await argon2.hash(DEMO_PASSWORD);
  for (const [phone, fullName, roleCode, unitId] of users) {
    await prisma.user.upsert({
      where: { phone },
      // Re-seeding fixes names, roles and units but never resets a password someone has changed.
      update: { fullName, roleId: roles[roleCode], unitId },
      create: { phone, fullName, roleId: roles[roleCode], unitId, passwordHash: hash, mustChangePassword: false },
    });
  }
  console.log(`Seed complete: 1 sector, 2 cells, 14 villages, ${isibos.length} isibos, ${users.length} users. Demo password: ${DEMO_PASSWORD}`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());