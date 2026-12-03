import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';

export function notFoundHandler(req, _res, next) {
  next(new AppError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}`));
}

// One error format everywhere: { code, message, details }
export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Some fields are invalid',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  if (err instanceof AppError) {
    return res.status(err.status).json({ code: err.code, message: err.message, details: err.details });
  }
  if (err?.code === 'P2002') {
    return res.status(409).json({ code: 'CONFLICT', message: 'A record with these values already exists', details: err.meta });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 'BAD_JSON', message: 'Invalid JSON body' });
  }
  req.log?.error({ err }, 'unhandled error');
  res.status(500).json({ code: 'INTERNAL', message: 'Something went wrong' });
}
