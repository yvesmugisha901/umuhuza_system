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

const UP = { VILLAGE: 'CELL', CELL: 'SECTOR' };
const FILE_OK = ['application/pdf', 'image/jpeg', 'image/png'];
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 3 * 1024 * 1024, files: 1 } });

// Optional single file in the "file" field; JSON bodies pass straight through.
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
  const d = await prisma.documentRequest.findFirst({ where: { AND: [{ id: req.params.id }, recordScope(req.user)] }, include });
  if (!d) throw notFound('Request not found');
  return d;
};

// The request must be open and waiting at the caller's own level.
const turn = async (req) => {
  const d = await mine(req);
  if (d.status !== 'SUBMITTED') throw badRequest('This request is already closed');
  if (d.currentLevel !== roleOf(req.user)) throw new AppError(403, 'FORBIDDEN', 'This request is waiting at another level');
  return d;
};

const noteSchema = z.object({ note: z.string().trim().max(500).optional() });
const newRef = () => `UMC-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

router.get('/', async (req, res) => {
  const data = await prisma.documentRequest.findMany({ where: recordScope(req.user), include, orderBy: { createdAt: 'desc' } });
  res.json({ data });
});

router.post('/', requirePermission('document.create'), withFile, async (req, res) => {
  const b = z.object({ residentId: z.string().min(1), type: z.string().trim().min(2).max(120) }).parse(req.body ?? {});
  const r = await prisma.resident.findFirst({ where: { AND: [{ id: b.residentId }, { status: 'ACTIVE' }, recordScope(req.user)] } });
  if (!r) throw badRequest('Resident not found in your area');
  const d = await prisma.documentRequest.create({
    data: {
      ref: newRef(), type: b.type, residentId: r.id, residentName: r.fullName,
      cellId: r.cellId, villageId: r.villageId, isiboId: r.isiboId, createdById: req.user.id,
      currentLevel: 'VILLAGE',
      events: { create: { action: 'Yasabwe', level: roleOf(req.user), byId: req.user.id } },
      attachments: fileData(req, 'SUPPORT'),
    },
    include,
  });
  await audit(req, { action: 'document.create', entity: 'DocumentRequest', entityId: d.id, after: { ref: d.ref, type: d.type } });
  res.status(201).json({ document: d });
});

// Kemura: settle it at this level (optionally attach the issued document).
router.post('/:id/issue', requirePermission('document.process'), withFile, async (req, res) => {
  const { note } = noteSchema.parse(req.body ?? {});
  const d = await turn(req);
  const u = await prisma.documentRequest.update({
    where: { id: d.id },
    data: {
      status: 'ISSUED',
      events: { create: { action: 'Cyatanzwe', level: d.currentLevel, note, byId: req.user.id } },
      attachments: fileData(req, 'ISSUED'),
    },
    include,
  });
  await audit(req, { action: 'document.issue', entity: 'DocumentRequest', entityId: d.id, before: { status: d.status }, after: { status: 'ISSUED' } });
  res.json({ document: u });
});

// Ohereza hejuru: approve and pass to the next level up.
router.post('/:id/forward', requirePermission('document.process'), async (req, res) => {
  const { note } = noteSchema.parse(req.body ?? {});
  const d = await turn(req);
  const next = UP[d.currentLevel];
  if (!next) throw badRequest('Umurenge is the top level: issue or reject this request');
  const u = await prisma.documentRequest.update({
    where: { id: d.id },
    data: { currentLevel: next, events: { create: { action: 'Yemejwe, yoherejwe hejuru', level: d.currentLevel, note, byId: req.user.id } } },
    include,
  });
  await audit(req, { action: 'document.forward', entity: 'DocumentRequest', entityId: d.id, before: { level: d.currentLevel }, after: { level: next } });
  res.json({ document: u });
});

router.post('/:id/reject', requirePermission('document.process'), async (req, res) => {
  const { note } = z.object({ note: z.string().trim().min(3).max(500) }).parse(req.body ?? {});
  const d = await turn(req);
  const u = await prisma.documentRequest.update({
    where: { id: d.id },
    data: { status: 'REJECTED', note, events: { create: { action: 'Cyanzwe', level: d.currentLevel, note, byId: req.user.id } } },
    include,
  });
  await audit(req, { action: 'document.reject', entity: 'DocumentRequest', entityId: d.id, before: { status: d.status }, after: { status: 'REJECTED' } });
  res.json({ document: u });
});

// Download an attached file (only if the request is visible to the caller).
router.get('/files/:fileId', async (req, res) => {
  const a = await prisma.attachment.findUnique({ where: { id: req.params.fileId } });
  if (!a || !a.docId) throw notFound('File not found');
  const ok = await prisma.documentRequest.findFirst({ where: { AND: [{ id: a.docId }, recordScope(req.user)] }, select: { id: true } });
  if (!ok) throw notFound('File not found');
  res.set({
    'Content-Type': a.mime,
    'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(a.fileName)}`,
    'X-Content-Type-Options': 'nosniff',
  });
  res.send(a.data);
});

export default router;