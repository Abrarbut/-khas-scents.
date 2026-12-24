# Khas Scents — Database Schema

PostgreSQL (Supabase in production, Docker locally). Schema source of
truth: `apps/api/src/database/schema/*.ts` (Drizzle). Migrations:
`apps/api/drizzle/` (see D-004).

## Conventions

- Primary keys: `uuid` default `gen_random_uuid()`.
- Timestamps: `timestamptz`, stored in UTC, `created_at` / `updated_at`.
- Money: `numeric(12,2)`. Quantities: `numeric(14,4)`. Never `float`.
- Soft delete / archive: `archived_at timestamptz null` on catalogue
  entities referenced by history.
- Optimistic concurrency: `version integer` on admin-edited entities
  (perfumes, variants, formulas, settings); updates require the expected
  version (`409 Conflict` otherwise).
- Enumerations: PostgreSQL enums for stable state machines (order status,
  transaction type); lookup tables for business-managed lists.
- RLS enabled on every table with no policies (D-005).

## Users and authorization

| Table        | Key columns                                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------------------------- |
| `profiles`   | `id` (= Supabase `auth.users.id`), `email`, `full_name`, `phone`, timestamps                                         |
| `user_roles` | `user_id` → profiles, `role` (enum `app_role`), `granted_by`, PK(user_id, role)                                      |
| `addresses`  | `user_id`, `label`, `recipient_name`, `phone`, `line1`, `line2`, `city`, `postal_code`, `instructions`, `is_default` |

Roles enum: `customer`, `owner`, `admin`, `order_staff`, `production_staff`.
Permission mapping lives in code (`apps/api/src/modules/auth/permissions.ts`).

## Catalogue

| Table                | Key columns                                                                                                                                                                                                                                                                                                          |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `categories`         | `name`, `slug` (unique), `description`, `sort_order`, `is_active`                                                                                                                                                                                                                                                    |
| `perfumes`           | `name`, `slug` (unique), `short_description`, `description`, `fragrance_family`, `top_notes text[]`, `middle_notes text[]`, `base_notes text[]`, `occasion`, `gender` (enum men/women/unisex), `longevity`, `projection`, `is_active`, `is_featured`, `is_new_arrival`, `popularity_score`, `archived_at`, `version` |
| `perfume_categories` | PK(`perfume_id`, `category_id`)                                                                                                                                                                                                                                                                                      |
| `perfume_images`     | `perfume_id`, `storage_path`, `url`, `alt_text`, `sort_order`, `is_primary`                                                                                                                                                                                                                                          |
| `perfume_variants`   | `perfume_id`, `volume_ml numeric(10,2) > 0`, `label`, `price`, `discount_price null` (< price), `is_active`, `min_order_qty ≥ 1`, `max_order_qty null` (≥ min), `sort_order`, `archived_at`, `version`; unique (`perfume_id`, `volume_ml`) where not archived                                                        |
| `size_presets`       | `volume_ml`, `label`, `sort_order` — suggested defaults shown in the admin                                                                                                                                                                                                                                           |

Indexes: `perfumes(is_active, archived_at)`, `perfumes(created_at)`,
GIN trigram on `perfumes.name` (search), GIN on note arrays,
`perfume_variants(perfume_id)`, `perfume_variants(price)`.

## Inventory and procurement

| Table                    | Key columns                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `suppliers`              | `name`, `contact_name`, `phone`, `email`, `address`, `notes`, `is_active`                                                                                                                                                                                                                                                                                                                                    |
| `inventory_items`        | `sku` (unique), `name`, `description`, `material_type` (enum: fragrance_oil, base, alcohol, fixative, additive, bottle, cap, sprayer, label, box, other), `unit` (enum: ml, l, g, kg, unit), `physical_qty ≥ 0`, `reserved_qty ≥ 0`, CHECK `reserved_qty ≤ physical_qty`, `min_stock_threshold`, `avg_unit_cost numeric(14,4)`, `default_supplier_id`, `expiry_date`, `storage_info`, `is_active`, `version` |
| `inventory_transactions` | `item_id`, `type` (enum below), `qty_before`, `qty_change` (signed), `qty_after`, `reserved_before`, `reserved_change`, `reserved_after`, `unit`, `unit_cost`, `order_id`, `batch_id`, `purchase_id`, `actor_id`, `reason`, `idempotency_key` (unique, nullable), `created_at`. **Append-only**: a trigger rejects UPDATE/DELETE.                                                                            |
| `purchases`              | `supplier_id`, `reference`, `purchase_date`, `total_cost`, `notes`, `created_by`                                                                                                                                                                                                                                                                                                                             |
| `purchase_items`         | `purchase_id`, `item_id`, `quantity > 0`, `unit`, `unit_cost`, `line_total`                                                                                                                                                                                                                                                                                                                                  |

Transaction types (`inventory_txn_type`): `purchase`, `reservation`,
`reservation_release`, `production_issue`, `return_to_stock`, `wastage`,
`adjustment`, `correction`.

Physical vs reserved: reservations change only `reserved_*` columns;
issues/returns/purchases change `qty_*` (physical). `available =
physical_qty − reserved_qty`.

`inventory_locations` (spec: optional) is deferred until multiple
storage locations are needed.

## Formulas

| Table                     | Key columns                                                                                                                                                                                                                                                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `perfume_formulas`        | `perfume_id`, `version_number` (unique per perfume), `name`, `mode` (enum `per_bottle` / `per_batch`), `reference_output_qty > 0`, `reference_output_unit` (ml), `status` (enum draft/active/inactive/archived), `effective_from`, `notes`, `created_by`, `updated_by`, `version`. Partial unique index: one `active` formula per perfume. |
| `formula_items`           | `formula_id`, `item_id`, `quantity > 0` (per reference output), `unit` (must equal item unit), `notes`                                                                                                                                                                                                                                     |
| `variant_packaging_items` | `variant_id`, `item_id`, `quantity_per_unit > 0` (D-010)                                                                                                                                                                                                                                                                                   |

A formula used by any reservation or production batch is immutable; edits
create a new version (copy-on-write).

Scaling: `required = item.quantity × (finished_ml / reference_output_qty)`.
For `per_bottle` mode the reference output is the bottle volume the
formula was written for (e.g. 100 ml); for `per_batch` it is the batch
size (e.g. 1000 ml). Both reduce to the same ratio arithmetic.

## Shopping and orders

| Table                  | Key columns                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `carts`                | `user_id` (unique), timestamps                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `cart_items`           | `cart_id`, `variant_id`, `quantity > 0`; unique (cart_id, variant_id)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `coupons`              | `code` (unique, case-insensitive), `type` (percentage/fixed), `value`, `min_order_total`, `max_discount`, `starts_at`, `expires_at`, `usage_limit`, `per_user_limit`, `used_count`, `is_active`                                                                                                                                                                                                                                                                                                                                                                    |
| `delivery_rules`       | `city null` (null = default), `charge`, `free_above null`, `is_active`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `orders`               | `order_number` (unique, human-readable `KS-YYMMDD-XXXX`), `user_id`, `status` (enum), `payment_method` (cod/bank_transfer), `payment_status`, `subtotal`, `discount_total`, `delivery_charge`, `grand_total`, `currency`, `coupon_id`, `coupon_code` snapshot, shipping snapshot (`ship_name`, `ship_phone`, `ship_line1`, `ship_line2`, `ship_city`, `ship_postal_code`, `ship_instructions`), `customer_notes`, `admin_notes` (private), `courier_name`, `tracking_number`, `idempotency_key`, `cancelled_reason`, timestamps; unique (user_id, idempotency_key) |
| `order_items`          | `order_id`, `perfume_id`, `variant_id`, **snapshots**: `perfume_name`, `variant_label`, `volume_ml`, `unit_price`, `discount_per_unit`, `quantity`, `line_total`. Immutable after insert.                                                                                                                                                                                                                                                                                                                                                                          |
| `order_status_history` | `order_id`, `from_status`, `to_status`, `actor_id`, `note`, `is_customer_visible`, `created_at`                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `order_reservations`   | `order_id`, `order_item_id`, `item_id`, `formula_id` (pinned, D-009), `quantity`, `status` (active/released/consumed)                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `payments`             | `order_id`, `method`, `amount`, `status`, `provider`, `provider_ref` (unique per provider), `proof_url`, `verified_by`, `verified_at`, `raw_payload jsonb`                                                                                                                                                                                                                                                                                                                                                                                                         |
| `coupon_redemptions`   | `coupon_id`, `user_id`, `order_id` (unique)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

Order status enum: `pending`, `confirmed`, `in_production`,
`quality_check`, `packaging`, `ready_for_dispatch`, `shipped`,
`delivered`, `cancelled`.

## Production

| Table                       | Key columns                                                                                                                                                                                                                                                                                                                            |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `production_batches`        | `batch_number` (unique), `order_id`, `order_item_id`, `perfume_id`, `variant_id`, `bottle_count`, `finished_qty_ml`, `formula_id`, `formula_snapshot jsonb` (frozen lines + mode + reference), `status` (planned/in_production/quality_check/completed/cancelled), `started_at`, `started_by`, `completed_at`, `completed_by`, `notes` |
| `production_consumptions`   | `batch_id`, `item_id`, `planned_qty`, `issued_qty`, `actual_qty null`, `unit`, `unit_cost` snapshot                                                                                                                                                                                                                                    |
| `production_wastage`        | `batch_id`, `item_id`, `quantity`, `reason`, `recorded_by`                                                                                                                                                                                                                                                                             |
| `production_quality_checks` | `batch_id`, `result` (pass/fail), `notes`, `checked_by`, `checked_at`                                                                                                                                                                                                                                                                  |

## Business operations

| Table                    | Key columns                                                                                                                                                      |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `expenses`               | `category`, `description`, `amount`, `incurred_on`, `created_by`                                                                                                 |
| `business_settings`      | `key` (PK), `value jsonb`, `updated_by`, `version` — contact details, WhatsApp number, social links, currency, payment methods enabled, COD limits, bank details |
| `banners`                | `title`, `subtitle`, `image_url`, `link_url`, `sort_order`, `starts_at`, `ends_at`, `is_active`                                                                  |
| `testimonials`           | `author_name`, `quote`, `rating`, `sort_order`, `is_active`                                                                                                      |
| `notifications`          | `channel` (email/whatsapp/sms), `recipient`, `template`, `payload jsonb`, `status`, `error`, `sent_at`                                                           |
| `admin_activity_logs`    | `actor_id`, `action`, `entity_type`, `entity_id`, `before jsonb`, `after jsonb`, `request_id`, `ip`, `created_at` (append-only)                                  |
| `newsletter_subscribers` | `email` (unique), `created_at`                                                                                                                                   |

## Migration status

See `docs/AI_HANDOVER.md` → "Database Migration Status" for the current
list of applied migrations.
