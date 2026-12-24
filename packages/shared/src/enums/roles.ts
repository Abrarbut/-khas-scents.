export const APP_ROLES = ['customer', 'owner', 'admin', 'order_staff', 'production_staff'] as const;
export type AppRole = (typeof APP_ROLES)[number];

/** Roles that may access the admin dashboard. */
export const STAFF_ROLES: readonly AppRole[] = [
  'owner',
  'admin',
  'order_staff',
  'production_staff',
];
