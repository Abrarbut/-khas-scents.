import { integer, numeric, timestamp, uuid } from 'drizzle-orm/pg-core';

export const id = () => uuid('id').primaryKey().defaultRandom();

export const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const createdAt = () =>
  timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

/** numeric(12,2) money column, returned as string. */
export const moneyCol = (name: string) => numeric(name, { precision: 12, scale: 2 });

/** numeric(14,4) quantity column, returned as string. */
export const qtyCol = (name: string) => numeric(name, { precision: 14, scale: 4 });

/** Optimistic-locking version counter. */
export const versionCol = () => integer('version').notNull().default(1);

export const tsCol = (name: string) => timestamp(name, { withTimezone: true });
