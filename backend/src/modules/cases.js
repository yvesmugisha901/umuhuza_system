import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../db.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { AppError, badRequest, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { ready, recordScope, roleOf } from '../lib/records.js';

const router = Router();
router.use(authenticate, ready);

// A case sits with one level at a time: ISIBO -> VILLAGE -> CELL -> SECTOR.
// OPEN means "still with the level that wrote it" (origin).
const AT = { ESCALATED_TO_VILLAGE: 'VILLAGE', ESCALATED_TO_CELL: 'CELL', ESCALATED_TO_SECTOR: 'SECTOR' };
const UP = { ISIBO: 'ESCALATED_TO_VILLAGE', VILLAGE: 'ESCALATED_TO_CELL', CELL: 'ESCALATED_TO_SECTOR' };
const TO = { ISIBO: 'VILLAGE', VILLAGE: 'CELL', CELL: 'SECTOR' };
const levelOf = (c) => (c.status === 'RESOLVED' ? null : c.status === 'OPEN' ? c.origin : AT[c.status]);

const FILE_OK = ['application/pdf', 'image/jpeg', 'image/png'];
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 3 * 1024 * 1024, files: 1 } });
const withFile = (req, res, next) => {
  if (!req.is('multipart/form-data')) return next();
  upload.single('file')(req, res, (err) => {
    if (err) return next(badRequest(err.code === 'LIMIT_FILE_SIZE' ? 'File is larger than 3 MB' : 'Upload failed'));
    if (req.file && !FILE_OK.includes(req.file.mimetype)) return next(badRequest('Only PDF, JPG or PNG files'));
    next();
  });
};
const fileData = (req, kind) => req.file
  ? { create: { kind, fileName: req.file.originalname, mime: req.file.mimetype, size: req.file.size, data: req.file.buffer, uploadedById: req.user.id } }
  : undefined;

const include = {
  events: { orderBy: { at: 'asc' } },
  attachments: { select: { id: true, kind: true, fileName: true, mime: true, size: true, createdAt: true } },
};

const mine = async (req) => {
  const c = await prisma.caseRecord.findFirst({ where: { AND: [{ id: req.params.id }, recordScope(req.user)] }, include });
  if (!c) throw notFound('Case not found');
  return c;
};

router.get('/', async (req, res) => {
  const data = await prisma.caseRecord.findMany({ where: recordScope(req.user), include, orderBy: { createdAt: 'desc' } });
  res.json({ data });
});

const createSchema = z.object({
  residentId: z.string().min(1),
  category: z.string().trim().max(40).nullish(),
  text: z.string().trim().min(3).max(1000),
});

router.post('/', requirePermission('case.create'), withFile, async (req, res) => {
  const b = createSchema.parse(req.body ?? {});
  const r = await prisma.resident.findFirst({ where: { AND: [{ id: b.residentId }, { status: 'ACTIVE' }, recordScope(req.user)] } });
  if (!r) throw badRequest('Resident not found in your area');
  const role = roleOf(req.user);
  const origin = ['ISIBO', 'VILLAGE', 'CELL', 'SECTOR'].includes(role) ? role : 'VILLAGE';
  const c = await prisma.caseRecord.create({
    data: {
      residentId: r.id, residentName: r.fullName, category: b.category || null, text: b.text, origin,
      cellId: r.cellId, villageId: r.villageId, isiboId: r.isiboId, createdById: req.user.id,
      events: { create: { action: 'Cyandikwe', level: origin, byId: req.user.id } },
      attachments: fileData(req, 'SUPPORT'),
    },
    include,
  });
  await audit(req, { action: 'case.create', entity: 'CaseRecord', entityId: c.id, after: { origin, category: c.category } });
  res.status(201).json({ case: c });
});

const noteSchema = z.object({ note: z.string().trim().max(500).nullish() });

// Ohereza hejuru
router.post('/:id/escalate', requirePermission('case.escalate'), async (req, res) => {
  const { note } = noteSchema.parse(req.body ?? {});
  const c = await mine(req), role = roleOf(req.user);
  if (levelOf(c) !== role) throw new AppError(403, 'FORBIDDEN', 'This case is not with your level');
  if (!UP[role]) throw badRequest('This case cannot go higher');
  const u = await prisma.caseRecord.update({
    where: { id: c.id },
    data: { status: UP[role], events: { create: { action: 'Cyoherejwe', level: TO[role], note: note || null, byId: req.user.id } } },
    include,
  });
  await audit(req, { action: 'case.escalate', entity: 'CaseRecord', entityId: c.id, before: { status: c.status }, after: { status: u.status } });
  res.json({ case: u });
});

// Kemura (optionally with a resolution file)
router.post('/:id/resolve', requirePermission('case.resolve'), withFile, async (req, res) => {
  const { note } = noteSchema.parse(req.body ?? {});
  const c = await mine(req), role = roleOf(req.user);
  if (levelOf(c) !== role) throw new AppError(403, 'FORBIDDEN', 'This case is not with your level');
  const u = await prisma.caseRecord.update({
    where: { id: c.id },
    data: {
      status: 'RESOLVED',
      events: { create: { action: 'Cyakemuwe', level: role, note: note || null, byId: req.user.id } },
      attachments: fileData(req, 'RESOLVED'),
    },
    include,
  });
  await audit(req, { action: 'case.resolve', entity: 'CaseRecord', entityId: c.id, before: { status: c.status }, after: { status: 'RESOLVED' } });
  res.json({ case: u });
});

router.get('/files/:fileId', async (req, res) => {
  const a = await prisma.attachment.findUnique({ where: { id: req.params.fileId } });
  if (!a || !a.caseId) throw notFound('File not found');
  const ok = await prisma.caseRecord.findFirst({ where: { AND: [{ id: a.caseId }, recordScope(req.user)] }, select: { id: true } });
  if (!ok) throw notFound('File not found');
  res.set({
    'Content-Type': a.mime,
    'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(a.fileName)}`,
    'X-Content-Type-Options': 'nosniff',
  });
  res.send(a.data);
});

export default router;