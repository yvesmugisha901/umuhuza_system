import { Router } from 'express';
import { z } from 'zod';
import argon2 from 'argon2';
import rateLimit from 'express-rate-limit';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { AppError } from '../lib/errors.js';
import { signAccess, sha256, newSecret } from '../lib/tokens.js';
import { audit } from '../lib/audit.js';
import { authenticate, loadUser } from '../middleware/auth.js';

const router = Router();
const secure = config.env === 'production';
const accessCookie = { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: config.accessTtlMin * 60_000 };
const refreshCookie = {
  httpOnly: true, secure, sameSite: 'lax', path: '/api/v1/auth',
  maxAge: config.refreshTtlDays * 86_400_000,
};

const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: config.loginRateLimit,
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: 'RATE_LIMITED', message: 'Too many attempts, try again later' },
});

async function startSession(req, res, userId) {
  const secret = newSecret();
  const session = await prisma.session.create({
    data: {
      userId,
      refreshTokenHash: sha256(secret),
      device: req.get('user-agent')?.slice(0, 200),
      expiresAt: new Date(Date.now() + config.refreshTtlDays * 86_400_000),
    },
  });
  res.cookie('umc_at', signAccess(userId), accessCookie);
  res.cookie('umc_rt', `${session.id}.${secret}`, refreshCookie);
}

const clearCookies = (res) => {
  res.clearCookie('umc_at', { path: '/' });
  res.clearCookie('umc_rt', { path: '/api/v1/auth' });
};

const loginSchema = z.object({
  phone: z.string().trim().min(9).max(15),
  password: z.string().min(1),
});

router.post('/login', loginLimiter, async (req, res) => {
  const { phone, password } = loginSchema.parse(req.body);
  const invalid = new AppError(401, 'INVALID_CREDENTIALS', 'Wrong phone number or password');

  const user = await prisma.user.findUnique({ where: { phone } });
  if (!user) {
    await audit(req, { action: 'auth.login_failed', entity: 'User', after: { phone }, actor: null });
    throw invalid;
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new AppError(423, 'ACCOUNT_LOCKED', 'Too many wrong attempts. Try again in a few minutes.');
  }

  const ok = await argon2.verify(user.passwordHash, password);
  if (!ok) {
    const attempts = user.failedAttempts + 1;
    const lock = attempts >= config.maxFailedLogins;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedAttempts: lock ? 0 : attempts,
        lockedUntil: lock ? new Date(Date.now() + config.lockMinutes * 60_000) : null,
      },
    });
    await audit(req, {
      action: lock ? 'auth.account_locked' : 'auth.login_failed',
      entity: 'User', entityId: user.id, actor: null,
    });
    throw invalid;
  }
  if (user.status !== 'ACTIVE') {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended. Contact your administrator.');
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  await startSession(req, res, user.id);
  const me = await loadUser(user.id);
  await audit(req, { action: 'auth.login', entity: 'User', entityId: user.id, actor: me });
  res.json({ user: me });
});

router.post('/refresh', async (req, res) => {
  const raw = req.cookies?.umc_rt;
  const [sessionId, secret] = (raw || '').split('.');
  if (!sessionId || !secret) throw new AppError(401, 'UNAUTHORIZED', 'Please sign in');

  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session || session.revokedAt || session.expiresAt < new Date()) {
    clearCookies(res);
    throw new AppError(401, 'UNAUTHORIZED', 'Please sign in');
  }
  if (session.refreshTokenHash !== sha256(secret)) {
    // An old (already rotated) token was replayed: assume theft and kill every session of this user.
    await prisma.session.updateMany({
      where: { userId: session.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    clearCookies(res);
    throw new AppError(401, 'UNAUTHORIZED', 'Please sign in');
  }

  const me = await loadUser(session.userId);
  if (!me || me.status !== 'ACTIVE') {
    clearCookies(res);
    throw new AppError(401, 'UNAUTHORIZED', 'Please sign in');
  }

  const next = newSecret(); // rotate
  await prisma.session.update({
    where: { id: session.id },
    data: {
      refreshTokenHash: sha256(next),
      expiresAt: new Date(Date.now() + config.refreshTtlDays * 86_400_000),
    },
  });
  res.cookie('umc_at', signAccess(me.id), accessCookie);
  res.cookie('umc_rt', `${session.id}.${next}`, refreshCookie);
  res.json({ user: me });
});

router.post('/logout', async (req, res) => {
  const [sessionId] = (req.cookies?.umc_rt || '').split('.');
  if (sessionId) {
    await prisma.session.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: new Date() } });
  }
  clearCookies(res);
  res.status(204).end();
});

const changeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'At least 8 characters').max(128),
});

router.post('/change-password', authenticate, async (req, res) => {
  const { currentPassword, newPassword } = changeSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!(await argon2.verify(user.passwordHash, currentPassword))) {
    throw new AppError(400, 'WRONG_PASSWORD', 'Current password is incorrect');
  }
  if (currentPassword === newPassword) {
    throw new AppError(400, 'SAME_PASSWORD', 'Choose a different password');
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await argon2.hash(newPassword), mustChangePassword: false },
  });
  await prisma.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  await startSession(req, res, user.id);
  await audit(req, { action: 'auth.change_password', entity: 'User', entityId: user.id });
  res.json({ user: await loadUser(user.id) });
});

export default router;
