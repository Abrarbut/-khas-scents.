import { z } from 'zod';

const booleanish = z.enum(['true', 'false', '1', '0']).transform((v) => v === 'true' || v === '1');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),

    DATABASE_URL: z.string().url(),
    DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
    DATABASE_SSL: booleanish.default(false),

    SUPABASE_URL: z.string().url().optional(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
    /** Legacy HS256 secret. If unset, tokens are verified against the project JWKS. */
    SUPABASE_JWT_SECRET: z.string().min(16).optional(),
    SUPABASE_JWT_AUDIENCE: z.string().default('authenticated'),
    STORAGE_BUCKET: z.string().default('product-images'),

    FRONTEND_URL: z.string().url().default('http://localhost:5173'),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:5173')
      .transform((v) =>
        v
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),

    RATE_LIMIT_ENABLED: booleanish.default(true),
    RATE_LIMIT_PUBLIC: z.coerce.number().int().positive().default(120),
    RATE_LIMIT_SEARCH: z.coerce.number().int().positive().default(40),
    RATE_LIMIT_CHECKOUT: z.coerce.number().int().positive().default(5),
    RATE_LIMIT_ADMIN: z.coerce.number().int().positive().default(120),
    REDIS_URL: z.string().url().optional(),

    EMAIL_PROVIDER: z.enum(['log', 'resend']).default('log'),
    EMAIL_API_KEY: z.string().optional(),
    EMAIL_FROM: z.string().default('Khas Scents <orders@example.com>'),
    ADMIN_NOTIFICATION_EMAIL: z.string().email().optional(),

    /** Enables /webhooks/payments once an online gateway is chosen. */
    PAYMENT_WEBHOOK_SECRET: z.string().min(24).optional(),
    SENTRY_DSN: z.string().url().optional(),
  })
  .superRefine((env, ctx) => {
    if (!env.SUPABASE_JWT_SECRET && !env.SUPABASE_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['SUPABASE_URL'],
        message: 'Either SUPABASE_JWT_SECRET or SUPABASE_URL (for JWKS) is required',
      });
    }
    if (env.EMAIL_PROVIDER !== 'log' && !env.EMAIL_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['EMAIL_API_KEY'],
        message: 'Required for email provider',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return result.data;
}

let cached: Env | undefined;

/** Lazily parsed, validated process environment. */
export function env(): Env {
  cached ??= parseEnv();
  return cached;
}
