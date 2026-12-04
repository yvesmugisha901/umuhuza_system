import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pino from 'pino';
import pinoHttp from 'pino-http';
import { config } from './config.js';
import { prisma } from './db.js';
import { AppError } from './lib/errors.js';
import { notFoundHandler, errorHandler } from './middleware/error.js';
import auth from './modules/auth.js';
import me from './modules/me.js';
import units from './modules/units.js';
import residents from './modules/residents.js';
import moves from './modules/moves.js';
import incoming from './modules/incoming.js';
import cases from './modules/cases.js';
import documents from './modules/documents.js';
import users from './modules/users.js';
import roles from './modules/roles.js';
import auditRoutes from './modules/audit.js';

export const app = express();

if (config.env === 'production') app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: config.corsOrigins, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
if (config.env !== 'test' && !process.env.VITEST) {
  app.use(pinoHttp({ logger: pino({ level: 'info' }) }));
}

app.get('/health', async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// CSRF defence for cookie auth: every state-changing request must carry a custom header.
// Browsers only send it cross-origin after a CORS preflight, which the allow-list controls.
app.use('/api/v1', (req, _res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('x-umc-client') !== 'web') throw new AppError(403, 'CSRF', 'Missing X-UMC-Client header');
  next();
});

app.use('/api/v1/auth', auth);
app.use('/api/v1/me', me);
app.use('/api/v1/units', units);
app.use('/api/v1/users', users);
app.use('/api/v1/roles', roles);
app.use('/api/v1/audit', auditRoutes);
app.use('/api/v1/residents', residents);
app.use('/api/v1/moves', moves);
app.use('/api/v1/incoming', incoming);
app.use('/api/v1/cases', cases);
app.use('/api/v1/documents', documents);

app.use(notFoundHandler);
app.use(errorHandler);
