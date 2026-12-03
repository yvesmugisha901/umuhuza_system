import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';

// Needs a migrated and seeded database: npm run db:migrate && npm run db:seed
const H = { 'x-umc-client': 'web' };
const PASSWORD = 'umc12345';
const P = {
  superAdmin: '0788000001', sector: '0788000002', cell: '0788000003',
  village: '0788000004', village2: '0788000005', cell2: '0788000006',
};
const api = '/api/v1';

async function login(phone, password = PASSWORD) {
  const agent = request.agent(app);
  const res = await agent.post(`${api}/auth/login`).set(H).send({ phone, password });
  return { agent, res, me: res.body.user };
}
const unitByName = (name) => prisma.adminUnit.findFirst({ where: { name } });

describe('authentication', () => {
  it('logs in each seeded role and returns different permissions', async () => {
    const perms = {};
    for (const [k, phone] of Object.entries({ superAdmin: P.superAdmin, sector: P.sector, cell: P.cell, village: P.village })) {
      const { res } = await login(phone);
      expect(res.status).toBe(200);
      perms[k] = res.body.user.permissions;
    }
    expect(perms.superAdmin).toContain('user.create');
    expect(perms.village).not.toContain('user.create');
    expect(perms.sector).toContain('document.approve');
    expect(perms.cell).toContain('incoming.verify');
    expect(perms.village).toContain('incoming.create');
  });

  it('rejects a wrong password with a generic error', async () => {
    const { res } = await login(P.village, 'wrong-password');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('requires authentication', async () => {
    expect((await request(app).get(`${api}/me`)).status).toBe(401);
  });

  it('rejects state-changing requests without the client header', async () => {
    const res = await request(app).post(`${api}/auth/login`).send({ phone: P.village, password: PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CSRF');
  });

  it('rotates refresh tokens and rejects a replayed one', async () => {
    const { agent, res } = await login(P.village2);
    const oldRt = res.headers['set-cookie'].find((c) => c.startsWith('umc_rt=')).split(';')[0];
    expect((await agent.post(`${api}/auth/refresh`).set(H)).status).toBe(200);
    const replay = await request(app).post(`${api}/auth/refresh`).set(H).set('Cookie', oldRt);
    expect(replay.status).toBe(401);
  });
});

describe('scope: a user only sees their own unit', () => {
  it('village user: /me scope is the village', async () => {
    const { agent } = await login(P.village);
    const { body } = await agent.get(`${api}/me`);
    expect(body.user.scope.level).toBe('VILLAGE');
    expect(body.user.scope.villageId).toBe(body.user.unit.id);
  });

  it('village user: /units returns only their own village', async () => {
    const { agent, me } = await login(P.village);
    const { body } = await agent.get(`${api}/units`);
    expect(body.data).toHaveLength(1);
    expect(body.data[0].id).toBe(me.unit.id);
  });

  it('village user: another village is 404, not 403', async () => {
    const { agent } = await login(P.village);
    const other = await unitByName('Rugunga');
    expect((await agent.get(`${api}/units/${other.id}`)).status).toBe(404);
  });

  it('village user: /users only lists users of their village', async () => {
    const { agent, me } = await login(P.village);
    // village role has no user.view, so it is blocked outright
    expect((await agent.get(`${api}/users`)).status).toBe(403);
    // and a cell officer only sees users inside the cell
    const cell = await login(P.cell);
    const { body } = await cell.agent.get(`${api}/users`);
    expect(body.data.length).toBeGreaterThan(0);
    for (const u of body.data) {
      expect(u.unit?.id === cell.me.unit.id || u.unit?.parentId === cell.me.unit.id).toBe(true);
    }
    expect(body.data.some((u) => u.phone === P.cell2)).toBe(false);
    expect(body.data.some((u) => u.phone === P.superAdmin)).toBe(false);
    expect(me.unit.type).toBe('VILLAGE');
  });

  it('cell user: sees own cell and its villages only', async () => {
    const { agent, me } = await login(P.cell);
    const { body } = await agent.get(`${api}/units`);
    expect(body.data).toHaveLength(8);
    for (const u of body.data) expect(u.id === me.unit.id || u.parentId === me.unit.id).toBe(true);
    const otherCell = await unitByName('Musezero');
    expect((await agent.get(`${api}/units/${otherCell.id}`)).status).toBe(404);
  });

  it('sector user sees both cells; super admin sees everything', async () => {
    const sector = await login(P.sector);
    const s = await sector.agent.get(`${api}/units`);
    expect(s.body.data).toHaveLength(17); // 1 sector + 2 cells + 14 villages
    const sup = await login(P.superAdmin);
    const all = await sup.agent.get(`${api}/units`);
    expect(all.body.data.length).toBeGreaterThanOrEqual(17);
  });

  it('audit log is scoped: cell officers cannot read it, sector sees only own scope', async () => {
    const cell = await login(P.cell);
    expect((await cell.agent.get(`${api}/audit`)).status).toBe(403);
    const sector = await login(P.sector);
    const { body } = await sector.agent.get(`${api}/audit`);
    for (const row of body.data) expect(row.sectorId).toBe(sector.me.scope.sectorId);
  });
});

describe('permissions', () => {
  it('only the super admin can create users or units', async () => {
    const payload = { fullName: 'Nope', phone: '0799999999', roleCode: 'VILLAGE', unitId: 'x' };
    for (const phone of [P.sector, P.cell, P.village]) {
      const { agent } = await login(phone);
      expect((await agent.post(`${api}/users`).set(H).send(payload)).status).toBe(403);
      expect((await agent.post(`${api}/units`).set(H).send({ type: 'CELL', name: 'X', parentId: 'x' })).status).toBe(403);
    }
  });

  it('role matrix cannot be edited by non-admins, and Super Admin role is locked', async () => {
    const village = await login(P.village);
    expect((await village.agent.get(`${api}/roles`)).status).toBe(403);
    const sup = await login(P.superAdmin);
    const roles = (await sup.agent.get(`${api}/roles`)).body.data;
    const superRole = roles.find((r) => r.code === 'SUPER_ADMIN');
    const res = await sup.agent.put(`${api}/roles/${superRole.id}/permissions`).set(H).send({ permissions: [] });
    expect(res.status).toBe(400);
  });
});

describe('user lifecycle (super admin creates accounts)', () => {
  const phone = `07${String(Date.now()).slice(-8)}`;
  afterAll(async () => {
    await prisma.user.deleteMany({ where: { phone } });
  });

  it('creates a user, forces a password change, then suspends', async () => {
    const sup = await login(P.superAdmin);
    const kabeza = await unitByName('Kabeza');

    // wrong unit type for the role is rejected
    const bad = await sup.agent.post(`${api}/users`).set(H)
      .send({ fullName: 'Test Leader', phone, roleCode: 'CELL', unitId: kabeza.id });
    expect(bad.status).toBe(400);

    const created = await sup.agent.post(`${api}/users`).set(H)
      .send({ fullName: 'Test Leader', phone, roleCode: 'VILLAGE', unitId: kabeza.id });
    expect(created.status).toBe(201);
    expect(created.body.temporaryPassword).toBeTruthy();
    expect(created.body.user.passwordHash).toBeUndefined();

    const { agent, res, me } = await login(phone, created.body.temporaryPassword);
    expect(res.status).toBe(200);
    expect(me.mustChangePassword).toBe(true);
    expect((await agent.get(`${api}/units`)).body.code).toBe('PASSWORD_CHANGE_REQUIRED');

    const changed = await agent.post(`${api}/auth/change-password`).set(H)
      .send({ currentPassword: created.body.temporaryPassword, newPassword: 'NewPassw0rd!' });
    expect(changed.status).toBe(200);
    expect((await agent.get(`${api}/units`)).status).toBe(200);

    // Kabeza now has an active user: it must drop out of the coverage list
    const cov = await sup.agent.get(`${api}/units/coverage`);
    expect(cov.body.data.some((u) => u.id === kabeza.id)).toBe(false);

    const sus = await sup.agent.post(`${api}/users/${created.body.user.id}/suspend`).set(H).send({});
    expect(sus.body.user.status).toBe('SUSPENDED');
    expect((await agent.get(`${api}/me`)).status).toBe(401); // existing token stops working at once
    expect((await login(phone, 'NewPassw0rd!')).res.status).toBe(403);
  });
});
