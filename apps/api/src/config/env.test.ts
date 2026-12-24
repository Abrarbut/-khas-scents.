import { describe, expect, it } from 'vitest';
import { parseEnv } from './env.js';

const base = {
  DATABASE_URL: 'postgres://u:p@localhost:5433/db',
  SUPABASE_JWT_SECRET: 'x'.repeat(32),
};

describe('parseEnv', () => {
  it('applies defaults', () => {
    const env = parseEnv(base);
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:5173']);
    expect(env.RATE_LIMIT_ENABLED).toBe(true);
  });

  it('splits CORS origins', () => {
    const env = parseEnv({ ...base, CORS_ORIGINS: 'https://a.com, https://b.com' });
    expect(env.CORS_ORIGINS).toEqual(['https://a.com', 'https://b.com']);
  });

  it('requires a database url', () => {
    expect(() => parseEnv({ SUPABASE_JWT_SECRET: 'x'.repeat(32) })).toThrow(/DATABASE_URL/);
  });

  it('requires a token verification source', () => {
    expect(() => parseEnv({ DATABASE_URL: base.DATABASE_URL })).toThrow(/SUPABASE_URL/);
  });
});
