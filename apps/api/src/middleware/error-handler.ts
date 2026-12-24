import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError, NotFoundError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.path}`));
};

interface PgLikeError {
  code?: string;
  constraint?: string;
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const requestId = String(req.id ?? '');

  if (err instanceof AppError) {
    if (err.status >= 500) req.log?.error({ err }, 'application error');
    res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details, requestId },
    });
    return;
  }

  // Malformed JSON bodies and oversized payloads from express.json().
  if (err?.type === 'entity.parse.failed') {
    res
      .status(400)
      .json({ error: { code: 'VALIDATION_ERROR', message: 'Malformed JSON body', requestId } });
    return;
  }
  if (err?.type === 'entity.too.large') {
    res
      .status(413)
      .json({ error: { code: 'VALIDATION_ERROR', message: 'Request body too large', requestId } });
    return;
  }

  const pg = (err?.cause ?? err) as PgLikeError;
  if (pg?.code === '23505') {
    res.status(409).json({ error: { code: 'CONFLICT', message: 'Duplicate value', requestId } });
    return;
  }
  if (pg?.code === '23514') {
    // CHECK constraint – e.g. stock would go negative. Never leak details.
    (req.log ?? logger).warn({ constraint: pg.constraint }, 'check constraint violated');
    res
      .status(409)
      .json({ error: { code: 'CONFLICT', message: 'Operation violates a data rule', requestId } });
    return;
  }

  (req.log ?? logger).error({ err }, 'unhandled error');
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong', requestId },
  });
};
