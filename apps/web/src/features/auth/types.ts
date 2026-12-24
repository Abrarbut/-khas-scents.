import type { AppRole } from '@khas/shared';

export interface Me {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  roles: AppRole[];
  permissions: string[];
  createdAt: string;
}
