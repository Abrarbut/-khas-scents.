import { inArray, sql } from 'drizzle-orm';
import type { Request } from 'express';
import { db, type Executor } from '../../database/client.js';
import { DEFAULT_SETTINGS } from '../../database/seed.js';
import { businessSettings } from '../../database/schema/index.js';
import { ValidationError } from '../../lib/errors.js';
import { audit } from '../audit/audit.service.js';
import {
  PUBLIC_SETTING_KEYS,
  SETTINGS_SCHEMAS,
  type SettingKey,
  type Settings,
} from './settings.schema.js';

/** All settings, falling back to defaults for keys never saved. */
export async function getSettings(ex: Executor = db()): Promise<Settings> {
  const rows = await ex.select().from(businessSettings);
  const stored = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const merged: Record<string, unknown> = {};
  for (const key of Object.keys(SETTINGS_SCHEMAS) as SettingKey[]) {
    const parsed = SETTINGS_SCHEMAS[key].safeParse(stored[key] ?? DEFAULT_SETTINGS[key]);
    merged[key] = parsed.success ? parsed.data : DEFAULT_SETTINGS[key];
  }
  return merged as Settings;
}

export async function getSetting<K extends SettingKey>(
  key: K,
  ex: Executor = db(),
): Promise<Settings[K]> {
  return (await getSettings(ex))[key];
}

export async function getPublicSettings() {
  const all = await getSettings();
  return Object.fromEntries(PUBLIC_SETTING_KEYS.map((k) => [k, all[k]]));
}

export async function updateSettings(req: Request, patch: Record<string, unknown>) {
  const entries = Object.entries(patch);
  const issues: { path: string; message: string }[] = [];
  const valid: [SettingKey, unknown][] = [];
  for (const [key, value] of entries) {
    const schema = SETTINGS_SCHEMAS[key as SettingKey];
    if (!schema) {
      issues.push({ path: key, message: 'Unknown setting' });
      continue;
    }
    const r = schema.safeParse(value);
    if (r.success) valid.push([key as SettingKey, r.data]);
    else
      issues.push(
        ...r.error.issues.map((i) => ({ path: [key, ...i.path].join('.'), message: i.message })),
      );
  }
  if (issues.length) throw new ValidationError('Invalid settings', issues);
  if (!valid.length) throw new ValidationError('Nothing to update');

  await db().transaction(async (tx) => {
    const before = await tx
      .select()
      .from(businessSettings)
      .where(
        inArray(
          businessSettings.key,
          valid.map(([k]) => k),
        ),
      );
    for (const [key, value] of valid) {
      await tx
        .insert(businessSettings)
        .values({ key, value, updatedBy: req.user!.id })
        .onConflictDoUpdate({
          target: businessSettings.key,
          set: { value, updatedBy: req.user!.id, version: sql`${businessSettings.version} + 1` },
        });
    }
    await audit(tx, req, {
      action: 'settings.update',
      entityType: 'settings',
      before: Object.fromEntries(before.map((b) => [b.key, b.value])),
      after: Object.fromEntries(valid),
    });
  });
  return getSettings();
}
