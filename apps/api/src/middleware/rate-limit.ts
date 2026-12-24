import type { RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit, type Options } from 'express-rate-limit';
import { env } from '../config/env.js';

const passthrough: RequestHandler = (_req, _res, next) => next();

function limiter(limit: number, windowMs: number, keyByUser = false, extra: Partial<Options> = {}) {
  if (!env().RATE_LIMIT_ENABLED) return passthrough;
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // Keyed by authenticated user where meaningful, so customers behind a
    // shared IP (mobile carriers, offices) are not locked out together.
    ...(keyByUser
      ? {
          keyGenerator: (req) =>
            req.user ? `user:${req.user.id}` : `ip:${ipKeyGenerator(req.ip ?? '')}`,
        }
      : {}),
    handler: (req, res, _next, options) => {
      res.status(options.statusCode).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests, please try again later',
          requestId: String(req.id ?? ''),
        },
      });
    },
    ...extra,
  });
}

const MINUTE = 60_000;

export const rateLimits = {
  public: () => limiter(env().RATE_LIMIT_PUBLIC, MINUTE),
  search: () => limiter(env().RATE_LIMIT_SEARCH, MINUTE),
  checkout: () => limiter(env().RATE_LIMIT_CHECKOUT, 15 * MINUTE, true),
  admin: () => limiter(env().RATE_LIMIT_ADMIN, MINUTE, true),
};
