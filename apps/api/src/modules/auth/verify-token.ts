import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { env } from '../../config/env.js';
import { UnauthenticatedError } from '../../lib/errors.js';

export interface VerifiedToken {
  sub: string;
  email: string;
  /** Supabase session id; useful for audit trails. */
  sessionId?: string;
  fullName?: string;
}

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;
let secretKey: Uint8Array | undefined;

function issuer(): string | undefined {
  const url = env().SUPABASE_URL;
  return url ? `${url.replace(/\/$/, '')}/auth/v1` : undefined;
}

/**
 * Verifies a Supabase access token (D-006). HS256 when SUPABASE_JWT_SECRET
 * is configured (legacy projects, tests); otherwise asymmetric keys from the
 * project's JWKS endpoint. Never trusts `user_metadata` for authorization.
 */
export async function verifyAccessToken(token: string): Promise<VerifiedToken> {
  const config = env();
  let payload: JWTPayload;
  try {
    const options = {
      audience: config.SUPABASE_JWT_AUDIENCE,
      ...(issuer() ? { issuer: issuer() } : {}),
    };
    if (config.SUPABASE_JWT_SECRET) {
      secretKey ??= new TextEncoder().encode(config.SUPABASE_JWT_SECRET);
      ({ payload } = await jwtVerify(token, secretKey, { ...options, algorithms: ['HS256'] }));
    } else {
      jwks ??= createRemoteJWKSet(new URL(`${issuer()}/.well-known/jwks.json`));
      ({ payload } = await jwtVerify(token, jwks, { ...options, algorithms: ['RS256', 'ES256'] }));
    }
  } catch {
    throw new UnauthenticatedError('Invalid or expired session');
  }

  const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
  if (!payload.sub || !email) throw new UnauthenticatedError('Invalid session');
  // Anonymous Supabase sessions cannot place orders or access accounts.
  if (payload.is_anonymous === true) throw new UnauthenticatedError('Sign in required');

  const meta = (payload.user_metadata ?? {}) as Record<string, unknown>;
  return {
    sub: payload.sub,
    email,
    sessionId: typeof payload.session_id === 'string' ? payload.session_id : undefined,
    fullName:
      typeof meta.full_name === 'string'
        ? meta.full_name
        : typeof meta.name === 'string'
          ? meta.name
          : undefined,
  };
}

/** Test hook: reset cached keys after env changes. */
export function resetTokenVerifierCache() {
  jwks = undefined;
  secretKey = undefined;
}
