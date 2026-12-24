import { afterAll } from 'vitest';
import { closeDb } from '../src/database/client.js';

process.env.NODE_ENV = 'test';
// Reserved test domain: admin copies are queued (and asserted) but never deliverable.
process.env.ADMIN_NOTIFICATION_EMAIL ??= 'alerts@example.test';

afterAll(async () => {
  await closeDb();
});
