import { describe, expect, it } from 'vitest';
import { signWebhook, verifyWebhook } from './webhook-signature.js';

const secret = 'test-secret-value';
const body = Buffer.from('{"type":"payment.succeeded"}');
const now = 1_800_000_000;
const header = (t: number, b: Buffer | string = body) => `t=${t},v1=${signWebhook(secret, t, b)}`;

describe('webhook signatures', () => {
  it('accepts a fresh, correctly signed body', () => {
    expect(verifyWebhook(body, header(now), secret, now)).toEqual({ ok: true });
  });

  it('rejects tampered bodies, wrong secrets and stale timestamps', () => {
    expect(verifyWebhook(Buffer.from('{"type":"x"}'), header(now), secret, now)).toMatchObject({
      reason: 'MISMATCH',
    });
    expect(verifyWebhook(body, header(now), 'other-secret', now)).toMatchObject({
      reason: 'MISMATCH',
    });
    expect(verifyWebhook(body, header(now - 301), secret, now)).toMatchObject({
      reason: 'EXPIRED',
    });
  });

  it('rejects missing and malformed headers', () => {
    expect(verifyWebhook(body, undefined, secret, now)).toMatchObject({ reason: 'MISSING' });
    expect(verifyWebhook(body, 'v1=abc', secret, now)).toMatchObject({ reason: 'MALFORMED' });
    expect(verifyWebhook(body, `t=${now},v1=zz`, secret, now)).toMatchObject({
      reason: 'MALFORMED',
    });
  });
});
