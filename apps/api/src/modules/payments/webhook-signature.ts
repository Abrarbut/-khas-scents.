import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Generic signed-webhook scheme: header `t=<unix seconds>,v1=<hex hmac>`
 * where the HMAC-SHA256 is over `${t}.${rawBody}`. A real gateway adapter
 * (JazzCash, Easypaisa, card) maps its own signature format onto this
 * check; the timestamp window blocks replays of old captured requests.
 */
export const SIGNATURE_TOLERANCE_SECONDS = 300;

export function signWebhook(secret: string, timestamp: number, rawBody: Buffer | string) {
  return createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest('hex');
}

export type VerifyResult =
  { ok: true } | { ok: false; reason: 'MISSING' | 'MALFORMED' | 'EXPIRED' | 'MISMATCH' };

export function verifyWebhook(
  rawBody: Buffer,
  header: string | undefined,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): VerifyResult {
  if (!header) return { ok: false, reason: 'MISSING' };
  const parts = Object.fromEntries(
    header.split(',').map((p) => {
      const i = p.indexOf('=');
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  );
  const t = Number(parts.t);
  const sig = parts.v1;
  if (!Number.isInteger(t) || !sig || !/^[0-9a-f]{64}$/.test(sig))
    return { ok: false, reason: 'MALFORMED' };
  if (Math.abs(nowSeconds - t) > SIGNATURE_TOLERANCE_SECONDS)
    return { ok: false, reason: 'EXPIRED' };
  const expected = Buffer.from(signWebhook(secret, t, rawBody), 'hex');
  const given = Buffer.from(sig, 'hex');
  return expected.length === given.length && timingSafeEqual(expected, given)
    ? { ok: true }
    : { ok: false, reason: 'MISMATCH' };
}
