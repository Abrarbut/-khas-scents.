import type { RequestHandler } from 'express';
import { ForbiddenError, UnauthenticatedError } from '../lib/errors.js';
import { resolveUser } from '../modules/auth/auth.service.js';
import type { Permission } from '../modules/auth/permissions.js';
import { verifyAccessToken } from '../modules/auth/verify-token.js';

function bearerToken(header: string | undefined): string | undefined {
  if (!header) return undefined;
  const [scheme, token] = header.split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token : undefined;
}

/**
 * Populates `req.user` from a bearer token.
 * - `required` (default): 401 without a valid token.
 * - `optional`: anonymous requests continue; an *invalid* token is still 401.
 */
export const authenticate =
  (mode: 'required' | 'optional' = 'required'): RequestHandler =>
  async (req, _res, next) => {
    const token = bearerToken(req.headers.authorization);
    if (!token) {
      if (mode === 'optional') return next();
      return next(new UnauthenticatedError());
    }
    const verified = await verifyAccessToken(token);
    req.user = await resolveUser(verified);
    req.log = req.log?.child({ userId: req.user.id });
    next();
  };

/** Requires every listed permission. Must run after `authenticate()`. */
export const authorize =
  (...required: Permission[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(new UnauthenticatedError());
    const missing = required.filter((p) => !req.user!.permissions.has(p));
    if (missing.length) return next(new ForbiddenError());
    next();
  };
