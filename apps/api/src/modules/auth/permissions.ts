import type { AppRole } from '@khas/shared';

/**
 * Fine-grained permissions (D-019). The mapping lives in code so that it
 * cannot be altered through admin settings.
 */
export const PERMISSIONS = [
  'admin:access',
  'catalog:write',
  'orders:read',
  'orders:write',
  'customers:read',
  'inventory:read',
  'inventory:write',
  'formulas:read',
  'formulas:write',
  'production:read',
  'production:write',
  'finance:read',
  'finance:write',
  'marketing:write',
  'settings:write',
  'roles:write',
  'audit:read',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ALL: readonly Permission[] = PERMISSIONS;

export const ROLE_PERMISSIONS: Record<AppRole, readonly Permission[]> = {
  customer: [],
  owner: ALL,
  admin: ALL.filter((p) => p !== 'roles:write'),
  order_staff: ['admin:access', 'orders:read', 'orders:write', 'customers:read', 'production:read'],
  production_staff: [
    'admin:access',
    'orders:read',
    'inventory:read',
    'formulas:read',
    'production:read',
    'production:write',
  ],
};

export function permissionsFor(roles: readonly AppRole[]): ReadonlySet<Permission> {
  return new Set(roles.flatMap((r) => ROLE_PERMISSIONS[r]));
}
