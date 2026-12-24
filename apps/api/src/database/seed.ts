/**
 * Seeds configuration defaults suggested by the specification (sizes and
 * categories). Safe to run repeatedly. Contains NO business data such as
 * prices or formulas — those are entered by the owner (spec §1).
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { closeDb, db } from './client.js';
import { businessSettings, categories, sizePresets } from './schema/index.js';
import { logger } from '../lib/logger.js';

const SIZE_PRESETS = [
  { volumeMl: '5', label: 'Tester', sortOrder: 1 },
  { volumeMl: '10', label: 'Small', sortOrder: 2 },
  { volumeMl: '30', label: 'Regular', sortOrder: 3 },
  { volumeMl: '50', label: 'Medium', sortOrder: 4 },
  { volumeMl: '100', label: 'Large', sortOrder: 5 },
];

const CATEGORIES = [
  ["Men's", 'mens'],
  ["Women's", 'womens'],
  ['Unisex', 'unisex'],
  ['Oud', 'oud'],
  ['Woody', 'woody'],
  ['Floral', 'floral'],
  ['Fresh', 'fresh'],
  ['Oriental', 'oriental'],
  ['Tester Collection', 'tester-collection'],
] as const;

/** Defaults the owner is expected to edit in the admin. Empty strings = not configured. */
export const DEFAULT_SETTINGS: Record<string, unknown> = {
  currency: 'PKR',
  'store.name': 'Khas Scents',
  'contact.phone': '',
  'contact.whatsapp': '',
  'contact.email': '',
  'contact.address': '',
  'social.instagram': '',
  'social.facebook': '',
  'social.tiktok': '',
  'payments.enabled': ['cod', 'bank_transfer'],
  'payments.bankDetails': { bankName: '', accountTitle: '', accountNumber: '', iban: '' },
  'orders.maxPendingCodPerCustomer': 3,
};

export async function seedDefaults() {
  const database = db();
  await database.insert(sizePresets).values(SIZE_PRESETS).onConflictDoNothing();
  await database
    .insert(categories)
    .values(CATEGORIES.map(([name, slug], i) => ({ name, slug, sortOrder: i + 1 })))
    .onConflictDoNothing();
  await database
    .insert(businessSettings)
    .values(Object.entries(DEFAULT_SETTINGS).map(([key, value]) => ({ key, value })))
    .onConflictDoNothing();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  seedDefaults()
    .then(() => logger.info('seeded defaults'))
    .catch((err) => {
      logger.error({ err }, 'seed failed');
      process.exitCode = 1;
    })
    .finally(() => closeDb());
}
