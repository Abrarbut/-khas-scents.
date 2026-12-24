import { ConflictError } from './errors.js';

/** Throws 409 when an update matched no row because the version moved on. */
export function assertUpdated<T>(rows: T[], entity: string): T {
  const row = rows[0];
  if (!row) {
    throw new ConflictError(`${entity} was changed by someone else. Reload and try again.`, {
      reason: 'VERSION_MISMATCH',
    });
  }
  return row;
}
