import { Router } from 'express';
import { z } from 'zod';
import { APP_ROLES, paginationQuerySchema, roleChangeSchema, type AppRole } from '@khas/shared';
import { ok, paged } from '../../lib/http.js';
import { authorize } from '../../middleware/authenticate.js';
import { input, validate } from '../../middleware/validate.js';
import * as users from './users.service.js';

const listQuery = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  role: z.enum(APP_ROLES).optional(),
});
const userParams = z.object({ id: z.uuid() });
const roleParams = userParams.extend({ role: z.enum(APP_ROLES) });

export const adminUsersRouter = Router();

adminUsersRouter.get(
  '/',
  authorize('customers:read'),
  validate({ query: listQuery }),
  async (req, res) => {
    const q = input<z.infer<typeof listQuery>>(req.valid.query);
    const { data, total } = await users.listUsers(q);
    paged(res, data, { page: q.page, pageSize: q.pageSize, total });
  },
);

adminUsersRouter.post(
  '/:id/roles',
  authorize('roles:write'),
  validate({ params: userParams, body: roleChangeSchema }),
  async (req, res) => {
    const { id } = input<{ id: string }>(req.valid.params);
    const { role } = input<{ role: AppRole }>(req.valid.body);
    ok(res, await users.grantRole(req, id, role));
  },
);

adminUsersRouter.delete(
  '/:id/roles/:role',
  authorize('roles:write'),
  validate({ params: roleParams }),
  async (req, res) => {
    const { id, role } = input<{ id: string; role: AppRole }>(req.valid.params);
    ok(res, await users.revokeRole(req, id, role));
  },
);
