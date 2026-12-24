/** Builds a wa.me click-to-chat link (spec §10). Returns null when no number is configured. */
export function whatsappLink(number: string | undefined | null, message?: string): string | null {
  const digits = (number ?? '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${text}`;
}

export const productInquiryMessage = (name: string, size?: string, url?: string) =>
  `Hello Khas Scents! I'd like to know more about ${name}${size ? ` (${size})` : ''}.${url ? `\n${url}` : ''}`;
