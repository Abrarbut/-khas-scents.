import { describe, expect, it } from 'vitest';
import { productInquiryMessage, whatsappLink } from './whatsapp';

describe('whatsappLink', () => {
  it('builds a wa.me link with an encoded message', () => {
    expect(whatsappLink('+92 300 1234567', 'Hi & hello')).toBe(
      'https://wa.me/923001234567?text=Hi%20%26%20hello',
    );
  });
  it('returns null when not configured', () => {
    expect(whatsappLink('')).toBeNull();
    expect(whatsappLink(undefined)).toBeNull();
  });
  it('writes a product inquiry', () => {
    expect(productInquiryMessage('Oud Noir', '50ml')).toContain('Oud Noir (50ml)');
  });
});
