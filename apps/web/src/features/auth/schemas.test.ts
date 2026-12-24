import { describe, expect, it } from 'vitest';
import { resetPasswordSchema, signUpSchema } from './schemas';

describe('auth form schemas', () => {
  const valid = {
    fullName: 'Ayesha',
    email: 'a@b.co',
    password: 'longenough',
    confirmPassword: 'longenough',
  };

  it('accepts a valid sign-up', () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects mismatched passwords on the confirm field', () => {
    const r = signUpSchema.safeParse({ ...valid, confirmPassword: 'different1' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(['confirmPassword']);
  });

  it('requires 8+ character passwords', () => {
    expect(
      resetPasswordSchema.safeParse({ password: 'short', confirmPassword: 'short' }).success,
    ).toBe(false);
  });
});
