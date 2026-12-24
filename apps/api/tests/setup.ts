import { afterAll } from 'vitest';
import { closeDb } from '../src/database/client.js';

process.env.NODE_ENV = 'test';

afterAll(async () => {
  await closeDb();
});
