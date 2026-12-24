import type { AppRole } from '@khas/shared';
import type { Permission } from '../modules/auth/permissions.js';

export interface AuthUser {
  id: string;
  email: string;
  roles: AppRole[];
  permissions: ReadonlySet<Permission>;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Set by the authenticate middleware when a valid token is present. */
      user?: AuthUser;
    }
  }
}
