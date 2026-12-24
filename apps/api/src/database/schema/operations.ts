import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, id, moneyCol, timestamps, tsCol, versionCol } from './_helpers.js';
import { notificationChannelEnum, notificationStatusEnum } from './enums.js';
import { profiles } from './users.js';

export const expenses = pgTable(
  'expenses',
  {
    id: id(),
    category: text('category').notNull(),
    description: text('description'),
    amount: moneyCol('amount').notNull(),
    incurredOn: date('incurred_on').notNull(),
    createdBy: uuid('created_by').references(() => profiles.id),
    ...timestamps,
  },
  (t) => [
    index('expenses_date_idx').on(t.incurredOn),
    check('expenses_amount_positive', sql`${t.amount} > 0`),
  ],
);

/** Key/value business settings (contact details, payment methods, limits…). */
export const businessSettings = pgTable('business_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedBy: uuid('updated_by').references(() => profiles.id),
  version: versionCol(),
  ...timestamps,
});

export const banners = pgTable('banners', {
  id: id(),
  title: text('title').notNull(),
  subtitle: text('subtitle'),
  imageUrl: text('image_url'),
  linkUrl: text('link_url'),
  sortOrder: integer('sort_order').notNull().default(0),
  startsAt: tsCol('starts_at'),
  endsAt: tsCol('ends_at'),
  isActive: boolean('is_active').notNull().default(true),
  ...timestamps,
});

export const testimonials = pgTable(
  'testimonials',
  {
    id: id(),
    authorName: text('author_name').notNull(),
    quote: text('quote').notNull(),
    rating: integer('rating'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [
    check('testimonials_rating_range', sql`${t.rating} is null or ${t.rating} between 1 and 5`),
  ],
);

export const notifications = pgTable(
  'notifications',
  {
    id: id(),
    channel: notificationChannelEnum('channel').notNull(),
    recipient: text('recipient').notNull(),
    template: text('template').notNull(),
    payload: jsonb('payload'),
    status: notificationStatusEnum('status').notNull().default('queued'),
    error: text('error'),
    /** Delivery attempts so far; dispatch gives up after a fixed number. */
    attempts: integer('attempts').notNull().default(0),
    sentAt: tsCol('sent_at'),
    ...timestamps,
  },
  (t) => [index('notifications_status_idx').on(t.status, t.createdAt)],
);

/** Append-only audit log of admin actions. */
export const adminActivityLogs = pgTable(
  'admin_activity_logs',
  {
    id: id(),
    actorId: uuid('actor_id').references(() => profiles.id),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    before: jsonb('before'),
    after: jsonb('after'),
    requestId: text('request_id'),
    ip: text('ip'),
    createdAt: createdAt(),
  },
  (t) => [
    index('admin_activity_entity_idx').on(t.entityType, t.entityId),
    index('admin_activity_actor_idx').on(t.actorId, t.createdAt),
  ],
);

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: id(),
  email: text('email').notNull().unique(),
  createdAt: createdAt(),
});
