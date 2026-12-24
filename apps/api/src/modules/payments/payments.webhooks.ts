import { Router, type Request } from 'express';
import { env } from '../../config/env.js';
import { db } from '../../database/client.js';
import { AppError, NotFoundError } from '../../lib/errors.js';
import { audit } from '../audit/audit.service.js';
import { verifyWebhook } from './webhook-signature.js';

let secretOverride: string | null | undefined;
/** Tests only: set (or clear with null) the webhook secret. */
export function setWebhookSecret(secret: string | null | undefined) {
  secretOverride = secret;
}
const secret = () =>
  secretOverride === undefined ? env().PAYMENT_WEBHOOK_SECRET : (secretOverride ?? undefined);

/**
 * Online payment gateway callbacks (spec §4.8, §10). Disabled (404) until
 * a gateway is chosen and PAYMENT_WEBHOOK_SECRET is set. Verified events
 * are recorded in the audit log only: no gateway is integrated yet, so no
 * order or payment is changed from here. Never trust a browser redirect.
 */
export const paymentWebhooksRouter = Router();

paymentWebhooksRouter.post('/payments', async (req: Request & { rawBody?: Buffer }, res) => {
  const key = secret();
  if (!key) throw new NotFoundError('Route');
  const check = verifyWebhook(req.rawBody ?? Buffer.alloc(0), req.get('Khas-Signature'), key);
  if (!check.ok)
    throw new AppError(401, 'UNAUTHENTICATED', 'Invalid webhook signature', {
      reason: check.reason,
    });
  await audit(db(), req, {
    action: 'payment.webhook_received',
    entityType: 'payment_webhook',
    after: req.body as object,
  });
  res.status(202).json({ data: { received: true } });
});
