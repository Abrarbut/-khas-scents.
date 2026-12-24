import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import type { RenderedEmail } from './templates.js';

export interface EmailProvider {
  send(to: string, email: RenderedEmail): Promise<{ id?: string }>;
}

/** Development provider: logs instead of sending. Message bodies are not logged (they contain addresses). */
const logProvider: EmailProvider = {
  async send(to, email) {
    logger.info(
      { to: to.replace(/(.).*(@.*)/, '$1***$2'), subject: email.subject },
      'email (log provider)',
    );
    return {};
  },
};

const resendProvider = (apiKey: string, from: string): EmailProvider => ({
  async send(to, email) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [to],
        subject: email.subject,
        text: email.text,
        html: email.html,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Email provider responded ${res.status}`);
    return (await res.json()) as { id?: string };
  },
});

let override: EmailProvider | null = null;

/** Tests can swap the provider. */
export function setEmailProvider(p: EmailProvider | null) {
  override = p;
}

export function emailProvider(): EmailProvider {
  if (override) return override;
  const config = env();
  return config.EMAIL_PROVIDER === 'resend' && config.EMAIL_API_KEY
    ? resendProvider(config.EMAIL_API_KEY, config.EMAIL_FROM)
    : logProvider;
}
