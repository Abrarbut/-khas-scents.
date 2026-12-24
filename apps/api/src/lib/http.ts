import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { PageMeta } from '@khas/shared';

/** Wraps an async handler so rejected promises reach the error middleware. */
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };

export const ok = <T>(res: Response, data: T, status = 200) => res.status(status).json({ data });

export const created = <T>(res: Response, data: T) => ok(res, data, 201);

export const paged = <T>(res: Response, data: T[], meta: PageMeta) =>
  res.status(200).json({ data, meta });

export const offsetFor = (page: number, pageSize: number) => (page - 1) * pageSize;
