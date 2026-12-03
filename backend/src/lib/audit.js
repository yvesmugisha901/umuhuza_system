import { prisma } from '../db.js';

// Never throws into the request path: a failed audit write is logged, not fatal.
export async function audit(req, { action, entity, entityId, before, after, actor }) {
  try {
    const a = actor ?? req.user;
    const s = a?.scope;
    await prisma.auditLog.create({
      data: {
        actorId: a?.id ?? null,
        action,
        entity,
        entityId,
        before: before ?? undefined,
        after: after ?? undefined,
        ip: req.ip,
        sectorId: s?.sectorId ?? null,
        cellId: s?.cellId ?? null,
        villageId: s?.villageId ?? null,
      },
    });
  } catch (err) {
    req.log?.error({ err }, 'audit write failed');
  }
}
