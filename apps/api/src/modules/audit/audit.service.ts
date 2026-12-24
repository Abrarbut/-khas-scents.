import type { Request } from 'express';
import type { Executor } from '../../database/client.js';
import { adminActivityLogs } from '../../database/schema/index.js';

export interface AuditEntry {
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
}

/**
 * Records an admin action (spec §3.20). Pass the same transaction executor
 * as the change itself so the audit row commits or rolls back with it.
 */
export async function audit(ex: Executor, req: Request, entry: AuditEntry) {
  await ex.insert(adminActivityLogs).values({
    actorId: req.user?.id ?? null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    before: entry.before ?? null,
    after: entry.after ?? null,
    requestId: req.id ? String(req.id) : null,
    ip: req.ip ?? null,
  });
}
