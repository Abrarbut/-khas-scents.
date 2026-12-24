import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vitest/config';

// Integration tests read .env.test when present; CI sets variables directly.
const testEnv = existsSync('.env.test')
  ? (parseEnv(readFileSync('.env.test', 'utf8')) as Record<string, string>)
  : {};

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['src/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'integration',
          include: ['tests/**/*.test.ts'],
          environment: 'node',
          setupFiles: ['tests/setup.ts'],
          env: { ...testEnv, NODE_ENV: 'test' },
          // Integration tests share one database; run files sequentially.
          fileParallelism: false,
          testTimeout: 20_000,
          hookTimeout: 30_000,
        },
      },
    ],
  },
});
