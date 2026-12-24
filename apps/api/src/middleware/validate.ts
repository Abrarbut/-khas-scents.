import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { ValidationError } from '../lib/errors.js';

interface Schemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Parsed and validated input; prefer this over req.body/query/params. */
      valid: { body?: unknown; query?: unknown; params?: unknown };
    }
  }
}

/**
 * Validates request parts with Zod. Parsed values are placed on `req.valid`
 * (Express 5 makes `req.query` read-only).
 */
export const validate =
  (schemas: Schemas): RequestHandler =>
  (req, _res, next) => {
    req.valid ??= {};
    const issues: { location: string; path: string; message: string }[] = [];
    for (const location of ['params', 'query', 'body'] as const) {
      const schema = schemas[location];
      if (!schema) continue;
      const result = schema.safeParse(req[location] ?? {});
      if (result.success) {
        req.valid[location] = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({ location, path: issue.path.join('.'), message: issue.message });
        }
      }
    }
    if (issues.length) return next(new ValidationError('Invalid request', issues));
    next();
  };

/** Typed accessor for validated input. */
export const input = <T>(value: unknown) => value as T;
