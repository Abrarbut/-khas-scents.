import type { Response } from 'express';
import type { PageMeta } from '@khas/shared';

// Note: Express 5 forwards rejected promises from handlers to the error
// middleware, so no async wrapper is needed.

export const ok = <T>(res: Response, data: T, status = 200) => res.status(status).json({ data });

export const created = <T>(res: Response, data: T) => ok(res, data, 201);

export const noContent = (res: Response) => res.status(204).end();

export const paged = <T>(res: Response, data: T[], meta: PageMeta & Record<string, unknown>) =>
  res.status(200).json({ data, meta });

export const offsetFor = (page: number, pageSize: number) => (page - 1) * pageSize;
