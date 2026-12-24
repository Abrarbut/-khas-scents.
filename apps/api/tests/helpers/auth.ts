import { randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';

export interface TestTokenOptions {
  sub?: string;
  email?: string;
  expiresIn?: string;
  secret?: string;
  audience?: string;
  fullName?: string;
  isAnonymous?: boolean;
}

/** Signs a Supabase-shaped HS256 access token for integration tests. */
export async function signTestToken(opts: TestTokenOptions = {}) {
  const sub = opts.sub ?? randomUUID();
  const email = opts.email ?? `user-${sub.slice(0, 8)}@example.com`;
  const secret = new TextEncoder().encode(opts.secret ?? process.env.SUPABASE_JWT_SECRET!);
  const token = await new SignJWT({
    email,
    role: 'authenticated',
    is_anonymous: opts.isAnonymous ?? false,
    user_metadata: opts.fullName ? { full_name: opts.fullName } : {},
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setAudience(opts.audience ?? 'authenticated')
    .setIssuedAt()
    .setExpirationTime(opts.expiresIn ?? '1h')
    .sign(secret);
  return { token, sub, email };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
