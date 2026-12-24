import { and, asc, eq, inArray, lt } from 'drizzle-orm';
import { env } from '../../config/env.js';
import { db, type Executor } from '../../database/client.js';
import { notifications } from '../../database/schema/index.js';
import { logger } from '../../lib/logger.js';
import { emailProvider } from './email-provider.js';
import { render, type TemplateName, type TemplatePayloads } from './templates.js';

export const MAX_ATTEMPTS = 5;

/**
 * Queues an email in the outbox inside the caller's transaction, so a
 * notification exists if and only if the business change committed.
 */
export async function enqueueEmail<T extends TemplateName>(
  ex: Executor,
  recipient: string | null | undefined,
  template: T,
  payload: TemplatePayloads[T],
) {
  if (!recipient) return;
  await ex.insert(notifications).values({ channel: 'email', recipient, template, payload });
}

/** Queues the admin copy when an admin notification address is configured. */
export async function enqueueAdminEmail<T extends TemplateName>(
  ex: Executor,
  template: T,
  payload: TemplatePayloads[T],
) {
  await enqueueEmail(ex, env().ADMIN_NOTIFICATION_EMAIL, template, payload);
}

export const adminUrl = (path: string) => `${env().FRONTEND_URL.replace(/\/$/, '')}/admin${path}`;

export const orderUrl = (orderId: string) =>
  `${env().FRONTEND_URL.replace(/\/$/, '')}/account/orders/${orderId}`;

/**
 * Sends queued emails. Rows are claimed with SKIP LOCKED so several API
 * instances can run this safely. Failures are retried up to MAX_ATTEMPTS.
 */
export async function dispatchPending(limit = 20) {
  const provider = emailProvider();
  let sent = 0;
  let failed = 0;
  await db().transaction(async (tx) => {
    const batch = await tx
      .select()
      .from(notifications)
      .where(
        and(
          inArray(notifications.status, ['queued', 'failed']),
          lt(notifications.attempts, MAX_ATTEMPTS),
        ),
      )
      .orderBy(asc(notifications.createdAt))
      .limit(limit)
      .for('update', { skipLocked: true });
    for (const n of batch) {
      try {
        const email = render(n.template as TemplateName, n.payload as never);
        await provider.send(n.recipient, email);
        await tx
          .update(notifications)
          .set({ status: 'sent', sentAt: new Date(), error: null, attempts: n.attempts + 1 })
          .where(eq(notifications.id, n.id));
        sent += 1;
      } catch (err) {
        failed += 1;
        await tx
          .update(notifications)
          .set({
            status: 'failed',
            error: String((err as Error).message).slice(0, 500),
            attempts: n.attempts + 1,
          })
          .where(eq(notifications.id, n.id));
      }
    }
  });
  if (sent || failed) logger.info({ sent, failed }, 'notifications dispatched');
  return { sent, failed };
}

/** Starts the in-process dispatcher loop. Returns a stop function. */
export function startDispatcher(intervalMs = 15_000) {
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    dispatchPending()
      .catch((err: unknown) => logger.error({ err }, 'notification dispatch failed'))
      .finally(() => {
        running = false;
      });
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
