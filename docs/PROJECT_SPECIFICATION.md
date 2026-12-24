# KHAS SCENTS

## Master Business, Product, Technical and AI-Agent Development Specification

**Project name:** Khas Scents\
**Repository name:** `khas-scents`\
**Project type:** Full-stack perfume e-commerce and business management
platform\
**Initial currency:** PKR\
**Primary users:** Customers, administrators and authorized staff\
**Document purpose:** This is the master specification for Claude Code,
OpenCode or another AI coding agent. It defines the business model,
functional requirements, technical architecture, security, inventory
rules, testing strategy, deployment and mandatory AI-agent handover
process.

------------------------------------------------------------------------

# 1. Instructions to the AI Coding Agent

You are the lead software architect and full-stack engineer responsible
for implementing Khas Scents.

This document is the primary business and technical specification. Do
not immediately generate the entire application. Work incrementally,
inspect the repository first, create the project documentation, then
implement and test one phase at a time.

## Mandatory first actions

1.  Inspect the repository and determine whether it is empty or already
    contains code.
2.  Inspect Git status, branches, recent commits and existing project
    conventions.
3.  Read `README.md` and all relevant documentation already present.
4.  Identify existing features, dependencies, migrations, tests and
    known issues.
5.  Compare the actual code with this specification.
6.  Identify ambiguities, risks and missing prerequisites.
7.  Create or update the documentation listed in Section 18.
8.  Present findings and a phased implementation plan before substantial
    coding.

If the repository already contains useful code, preserve working
functionality. Do not rebuild or replace working features without a
documented reason.

## Mandatory development rules

-   Implement one phase and manageable task at a time.
-   Do not generate the whole application in one enormous change.
-   Do not mark a feature complete until acceptance criteria and
    relevant tests pass.
-   Never claim a test passed unless it was actually run.
-   Do not invent business data, perfume formulas, prices or chemical
    quantities.
-   Do not put business logic in React components.
-   Keep modules independent and maintainable.
-   Do not hardcode business-managed values such as product sizes,
    prices, formulas, chemical names or delivery charges.
-   Keep security invariants in backend code; do not let configurable
    settings bypass inventory or authorization rules.
-   Update project documentation and `AI_HANDOVER.md` after every
    meaningful work session.
-   Make small, descriptive Git commits.
-   If a requirement is ambiguous or unsafe to implement, document the
    issue and ask one focused question rather than guessing.

------------------------------------------------------------------------

# 2. Business Overview

Khas Scents is a perfume-making business. The business already has
available perfume samples, fragrances and raw chemicals. The website is
primarily a customer-facing catalogue and ordering platform, supported
by an admin dashboard for business operations.

This is **not a multi-vendor marketplace** and is not primarily a
reseller website for external perfume brands.

Customers should be able to:

-   Browse available perfumes without creating an account.
-   View perfume images, descriptions and fragrance information.
-   See available bottle sizes and prices.
-   Select a size and quantity.
-   Add products to a cart.
-   Authenticate when proceeding to checkout.
-   Place and track orders.
-   Contact the business through WhatsApp.

The owner/admin should be able to:

-   Manage perfumes, categories, images, sizes and prices.
-   Manage chemical and other raw-material inventory.
-   Define, edit, duplicate, reset and version perfume formulas.
-   Manage customer orders.
-   Confirm orders and reserve required materials.
-   Start production and trigger chemical consumption.
-   Record actual material usage, wastage and adjustments.
-   Track sales, expenses, estimated costs and profit.
-   Configure normal business settings without changing source code.

The platform must be configurable, secure, responsive, maintainable and
suitable for real business use.

------------------------------------------------------------------------

# 3. Core Business Rules

These rules are foundational and must be enforced by the backend.

1.  Browsing the catalogue does not require authentication.
2.  Customer authentication is required before placing an order.
3.  Supported initial login methods are email/password and Google OAuth.
4.  A customer phone number is required at checkout for delivery.
5.  Admin controls which perfumes and sizes are available.
6.  Admin controls prices and discounts.
7.  Bottle sizes are dynamic; 5ml, 10ml, 30ml, 50ml and 100ml are
    suggested defaults, not hardcoded limits.
8.  Custom sizes such as 15ml, 20ml, 40ml, 75ml or any valid positive ml
    value must be supported.
9.  One perfume may use one or many chemicals/materials.
10. Formula quantities and formula mode are configurable by authorized
    admins.
11. Both per-bottle and per-batch formula definitions must be supported.
12. Chemical reservations occur at the appropriate order-confirmation
    stage.
13. Actual chemical consumption is recorded when the admin marks
    production as started.
14. A customer placing an order must never directly cause chemical
    consumption.
15. Inventory must never become negative.
16. Duplicate production-start requests must never deduct materials
    twice.
17. Historical orders and production records must preserve the prices,
    sizes and formula versions used at that time.
18. Cancellation before production releases reservations without
    changing physical stock.
19. Cancellation or adjustment after production starts requires
    reconciliation; do not automatically restore consumed materials.
20. Admin actions that affect inventory or financial records must be
    auditable.

------------------------------------------------------------------------

# 4. Customer Website

## 4.1 Homepage

Create a premium perfume shopping experience with:

-   Navigation bar and Khas Scents logo.
-   Hero section and attractive perfume photography.
-   Business introduction.
-   Featured perfumes.
-   Popular/best-selling perfumes.
-   New arrivals.
-   Fragrance categories.
-   Customer reviews/testimonials.
-   Contact and WhatsApp section.
-   Optional newsletter subscription.
-   Footer with contact details, policies and social links.

The visual style should feel like a premium fragrance business, not a
generic template.

## 4.2 Product catalogue

Customers can browse all active products that the admin has made
available.

Each perfume may include:

-   Name and unique slug.
-   Short and full description.
-   Multiple photographs.
-   Fragrance family.
-   Top, middle and base notes.
-   Occasion or use information.
-   Gender/category classification where appropriate.
-   Longevity/projection information where supplied by the business.
-   Categories.
-   Available bottle sizes.
-   Price and optional discounted price per size.
-   Availability.
-   Featured and new-arrival flags.

Categories must be admin-managed, not permanently hardcoded. Suggested
initial categories include men's, women's, unisex, oud, woody, floral,
fresh, oriental and tester collection.

## 4.3 Search, filtering and sorting

Implement:

-   Search by perfume name.
-   Search by fragrance notes where practical.
-   Filter by category.
-   Filter by price range.
-   Filter by available size.
-   Sort by price ascending/descending.
-   Sort by popularity.
-   Sort by newest.
-   Featured products filter.

Use database-side filtering and pagination. Do not load the entire
catalogue into the browser.

## 4.4 Product detail page

Display:

-   Image gallery.
-   Product name.
-   Description.
-   Fragrance information.
-   Available sizes and prices.
-   Discount information.
-   Availability.
-   Quantity selector.
-   Add to Cart.
-   Buy Now.
-   Related perfumes.
-   Product-specific WhatsApp inquiry.

Only show sizes and prices that are active and available for purchase.

## 4.5 Dynamic bottle sizes and pricing

The admin can create, edit, enable or disable any valid bottle size.

Suggested initial sizes:

  Size    Suggested label
  ------- -----------------
  5ml     Tester
  10ml    Small
  30ml    Regular
  50ml    Medium
  100ml   Large

These are defaults only. Custom sizes such as 15ml, 20ml, 40ml, 75ml,
150ml or other positive ml quantities must be supported.

Each product variant should support:

-   Volume in ml.
-   Display label.
-   Selling price.
-   Optional discounted price.
-   Availability/active status.
-   Minimum order quantity.
-   Optional maximum order quantity.
-   Display order.

A variant belongs to a perfume. Different perfumes may offer different
sizes.

Example values (illustrative only):

  Perfume        Size       Price
  ----------- ------- -----------
  Perfume A       5ml     Rs. 250
  Perfume A      10ml     Rs. 450
  Perfume A      30ml   Rs. 1,000
  Perfume A      40ml   Rs. 1,250
  Perfume A      50ml   Rs. 1,500
  Perfume A     100ml   Rs. 2,800

A customer ordering 3 × 50ml must result in 150ml of finished perfume
being included in production planning.

Prices must be validated and calculated by the backend. Never trust
prices sent by the browser.

## 4.6 Shopping cart

Support:

-   Add multiple perfumes and variants.
-   Update quantities.
-   Remove items.
-   Show product images, size, unit price and quantity.
-   Calculate subtotal.
-   Apply coupons.
-   Calculate discounts.
-   Calculate delivery charges.
-   Calculate final total.

Revalidate product status, variant availability, current prices and
order limits on the backend during checkout.

Anonymous users may maintain a local/session cart. On login, merge it
safely with the customer's server-side cart, avoiding duplicate or
invalid items.

## 4.7 Customer authentication and accounts

Browsing is public. Authentication is mandatory at checkout.

Initial methods:

-   Email and password.
-   Google OAuth.

Collect/maintain:

-   Full name.
-   Email.
-   Phone number.
-   Delivery address.
-   City.
-   Optional postal code.
-   Optional delivery instructions.

Phone number is required for order placement.

Customer account features:

-   Profile management.
-   Saved delivery addresses.
-   Order history.
-   Order details.
-   Order tracking.
-   Reorder.
-   Logout.

Use Supabase Auth for identity. Do not create a separate password
database.

## 4.8 Checkout and payments

Initial payment methods:

1.  Cash on Delivery.
2.  Bank Transfer.

Keep the payment module extensible for future JazzCash, Easypaisa and
card payment integrations.

Checkout must show:

-   Customer details.
-   Delivery address.
-   Items, sizes and quantities.
-   Unit prices and line totals.
-   Subtotal.
-   Discounts.
-   Delivery charges.
-   Grand total.
-   Payment method.
-   Order confirmation.

Do not mark an online payment successful based only on a frontend
redirect. Verify payment provider callbacks/webhooks on the backend.

## 4.9 Order tracking

Suggested statuses:

-   Pending.
-   Confirmed.
-   In Production.
-   Quality Check.
-   Packaging.
-   Ready for Dispatch.
-   Shipped.
-   Delivered.
-   Cancelled.

Display a customer-safe order timeline with timestamps. Do not expose
private admin notes, formula details, supplier details or internal cost
information.

------------------------------------------------------------------------

# 5. Admin Dashboard

The admin dashboard is the business control centre. It must be protected
by backend authorization, not merely hidden frontend routes.

## 5.1 Dashboard overview

Display:

-   Total revenue.
-   Today's revenue.
-   Monthly revenue.
-   Total orders.
-   Pending orders.
-   Confirmed orders.
-   Orders in production.
-   Delivered orders.
-   Cancelled orders.
-   Total customers.
-   Active perfumes.
-   Total chemical inventory.
-   Low-stock materials.
-   Estimated production capacity.
-   Best-selling perfumes.

Charts:

-   Daily sales.
-   Monthly sales.
-   Revenue trends.
-   Best-selling products.
-   Order-status distribution.

Date filters:

-   Today.
-   Last 7 days.
-   Last 30 days.
-   This month.
-   Previous month.
-   Custom date range.

All financial figures must come from real database records and clearly
distinguish revenue from profit.

## 5.2 Product management

Admin can:

-   Create perfumes.
-   Edit perfumes.
-   Archive and restore perfumes.
-   Upload multiple images.
-   Edit descriptions and fragrance notes.
-   Assign categories.
-   Enable/disable products.
-   Feature products.
-   Mark new arrivals.
-   Manage variants/sizes.
-   Set prices and discounts.
-   Set minimum and optional maximum order quantities.

Use soft deletion/archive where historical orders reference a product.
Deleting or archiving a product must not break order history.

## 5.3 Size and price management

Admin can add custom sizes, edit prices, disable variants, re-enable
them, set discounts and configure order limits.

Changing a current price must not alter historical order totals. Save
immutable product name, size, unit price and relevant discount snapshots
in order items.

## 5.4 Order management

Admin can:

-   View and filter orders.
-   View order details and customer contact information.
-   Confirm or reject/cancel orders.
-   View selected perfumes, sizes and quantities.
-   See reservation requirements.
-   Start production.
-   Update quality-check and packaging status.
-   Mark ready for dispatch.
-   Add courier/tracking information.
-   Mark shipped/delivered.
-   Print/download invoices.
-   Handle cancellation and refund workflows.

All status transitions must be validated by the backend. Prevent invalid
transitions.

## 5.5 Customer management

Admin can view customer profiles, contact information, order history and
total spending. Restrict sensitive information to authorized roles.

## 5.6 Marketing management

Support:

-   Coupon creation.
-   Fixed or percentage discounts.
-   Expiration dates.
-   Usage limits.
-   Promotional banners.
-   Featured products.
-   Seasonal campaigns.
-   Optional free-shipping thresholds.

------------------------------------------------------------------------

# 6. Chemical and Raw-Material Inventory

This is a critical part of Khas Scents.

## 6.1 Inventory item management

Track chemicals and other materials such as fragrance oils, bases,
bottles, caps, sprayers, labels and packaging boxes.

Each inventory item should support:

-   Name.
-   Internal code/SKU.
-   Description.
-   Material type/category.
-   Unit of measurement.
-   Physical quantity.
-   Reserved quantity.
-   Available quantity.
-   Minimum stock threshold.
-   Purchase cost.
-   Supplier.
-   Purchase date.
-   Optional expiry date.
-   Optional storage information.
-   Active/inactive status.

Use consistent units. For example, liquid ingredients may use ml or
litres, while materials measured by mass may use grams or kilograms. Do
not silently convert mass and volume; a documented density-based
conversion would be needed.

Store quantities with decimal precision. Prefer a canonical unit per
inventory item and store its unit explicitly.

## 6.2 Physical, reserved and available stock

Maintain separate values:

-   **Physical stock:** Current quantity physically on hand.
-   **Reserved stock:** Quantity allocated to confirmed orders but not
    yet consumed.
-   **Available stock:** Physical stock minus reserved stock.

Formula:

`available_stock = physical_stock - reserved_stock`

Reservations must be calculated from the applicable formula version and
order quantities. If formulas or order quantities change before
production, revalidate and adjust reservations transactionally.

## 6.3 Formula management

One perfume may contain one or many chemicals/materials.

Admin can:

-   Create a formula.
-   Add/remove ingredients.
-   Edit required quantities.
-   Duplicate a formula.
-   Reset or replace a formula.
-   Create a new version.
-   Activate/deactivate a version.
-   View formula history.

Support both formula modes:

### Mode A: Per-bottle formula

Example: one 100ml finished perfume requires 5ml Chemical A and 2ml
Chemical B.

### Mode B: Per-batch formula

Example: a 1,000ml finished batch requires 50ml Chemical A and 20ml
Chemical B.

The system must scale ingredient requirements according to the finished
quantity being produced. Formula definitions must specify their
reference batch/output quantity and units.

Do not assume all ingredient quantities sum to the finished perfume
volume unless the business explicitly configures a complete
mass/volume-balanced formula. Validate and flag incomplete or
inconsistent formulas for admin review.

Formula records should support:

-   Formula name/version.
-   Related perfume.
-   Formula mode.
-   Reference finished output quantity and unit.
-   Ingredient/material lines.
-   Required quantity per reference output.
-   Effective date.
-   Status.
-   Created/updated by.
-   Notes.

## 6.4 Formula versioning

Never overwrite historical formulas used by production.

Example:

-   Perfume A Formula V1.
-   Perfume A Formula V2.
-   Perfume A Formula V3.

When production starts, snapshot the exact formula version and
ingredient requirements into the production record. Later formula edits
must not change earlier production records.

## 6.5 Example chemical consumption

Illustrative example:

-   Chemical A physical stock: 100ml.
-   Formula requirement: 5ml per 100ml finished perfume.
-   Customer order: 2 × 100ml bottles.
-   Required Chemical A: 10ml.
-   Remaining physical stock after production starts: 90ml, assuming
    actual usage equals planned usage and no wastage.

For multiple chemicals:

-   Chemical A stock: 100ml; formula uses 5ml per bottle.
-   Chemical B stock: 200ml; formula uses 10ml per bottle.
-   Production: 3 bottles.

Expected planned consumption: - Chemical A: 15ml; remaining 85ml. -
Chemical B: 30ml; remaining 170ml.

These are test examples only. The business owner supplies real formulas.

## 6.6 Reservation and deduction workflow

Required sequence:

1.  Customer submits order.
2.  Admin reviews and confirms order.
3.  Backend calculates required materials using the currently applicable
    formula version.
4.  Backend checks available inventory.
5.  Backend reserves required quantities transactionally.
6.  Admin marks order/batch as In Production.
7.  Backend verifies reservation and stock.
8.  Backend deducts planned/issued material quantities from physical
    inventory and releases corresponding reservations in one
    transaction.
9.  Backend creates consumption/issue records and snapshots the formula
    version.
10. Production continues through quality check and packaging.
11. At completion, admin records actual quantities used and
    wastage/returns as appropriate.
12. Any difference between planned and actual quantities is reconciled
    through auditable inventory transactions.

The exact accounting model for planned issue versus actual consumption
must be consistent. Do not both deduct at production start and deduct
again at completion. A recommended approach is to issue/deduct the
planned quantity at production start, then reconcile differences at
completion with additional consumption, return-to-stock or wastage
transactions.

If stock is insufficient, do not start production. Show the affected
materials, required quantity and available quantity.

If an order is cancelled before production, release reservations and
leave physical stock unchanged.

If production has started, do not automatically restore all materials on
cancellation. Require an authorized reconciliation for consumed, unused,
returned or wasted quantities.

## 6.7 Inventory transaction history

Every inventory change must have an immutable transaction record.

Transaction types may include:

-   Purchase/stock receipt.
-   Reservation.
-   Reservation release.
-   Production issue/consumption.
-   Return to stock.
-   Wastage.
-   Manual adjustment.
-   Correction.

Record:

-   Inventory item.
-   Quantity before.
-   Quantity change.
-   Quantity after.
-   Unit.
-   Transaction type.
-   Related order.
-   Related production batch.
-   Timestamp.
-   Admin/staff actor.
-   Reason/notes.
-   Idempotency reference where applicable.

Never allow silent stock changes. Admin adjustments require a reason and
must be audited.

## 6.8 Production capacity

Where a formula is valid, calculate estimated production capacity based
on available ingredients.

For each required ingredient, calculate how many reference batches can
be made from available quantity. The limiting ingredient determines
maximum theoretical output.

Clearly label this as an estimate. It must account for reservations and
must not promise production if other required ingredients, packaging or
operational constraints are unavailable.

------------------------------------------------------------------------

# 7. Production Management

## 7.1 Production workflow

Suggested workflow:

1.  Pending.
2.  Confirmed.
3.  Materials Reserved.
4.  In Production.
5.  Quality Check.
6.  Packaging.
7.  Ready for Dispatch.
8.  Shipped.
9.  Delivered.
10. Cancelled where valid.

Keep order status and production-batch status separate if needed. One
order may contain multiple perfumes and may require multiple production
batches.

## 7.2 Production batch records

Each batch should contain:

-   Unique batch number.
-   Related order and order item.
-   Perfume and variant.
-   Finished quantity.
-   Bottle size and number of bottles.
-   Formula version snapshot.
-   Planned material requirements.
-   Actual material usage.
-   Wastage.
-   Production start/completion dates.
-   Responsible staff/admin.
-   Production notes.
-   Quality-check result.
-   Status.

Support partial production and multiple batches for an order where
practical.

## 7.3 Production completion and reconciliation

At production completion:

-   Record actual material usage.
-   Record wastage.
-   Record unused material returned to inventory.
-   Update finished-product/production status.
-   Update order timeline.
-   Preserve all transaction history.

Use idempotent operations so retries cannot duplicate deductions or
completion records.

------------------------------------------------------------------------

# 8. Purchasing, Suppliers and Other Inventory

Support supplier records and purchase entries.

Admins can:

-   Add/edit suppliers.
-   Record material purchases.
-   Select inventory item.
-   Record quantity and unit.
-   Record unit cost and total cost.
-   Record purchase date and reference.
-   Update stock transactionally.
-   View purchase history.

Provide low-stock alerts for chemicals, bottles and packaging. Allow
admins to configure thresholds.

Optional expiry tracking should be available for materials where
relevant.

------------------------------------------------------------------------

# 9. Financial Management and Analytics

Track:

-   Gross sales/revenue.
-   Discounts.
-   Refunds.
-   Delivery charges.
-   Material costs.
-   Packaging costs.
-   Other production costs.
-   Operating expenses.
-   Estimated cost of goods.
-   Estimated gross profit.

Do not label revenue as profit.

Store historical cost snapshots or cost layers so a later change to a
chemical's purchase cost does not rewrite previous production costs.

Provide filters by date, perfume, category and order status. Allow CSV
export initially; PDF reports may be added if practical.

Financial information and material purchase costs must be restricted to
authorized admins.

------------------------------------------------------------------------

# 10. Communication and Integrations

## WhatsApp

Initially implement a click-to-chat link:

-   Floating WhatsApp contact button.
-   Product-specific inquiry message.
-   Customer support contact.

Keep the architecture ready for WhatsApp Business API notifications, but
do not claim automated messages work until official API credentials and
templates are configured.

## Email

Support configurable email delivery for:

-   Account-related messages where enabled.
-   Password reset through Supabase Auth.
-   Order confirmation.
-   Order status updates.
-   New-order admin notification.

## Future integrations

Keep modular integration boundaries for:

-   JazzCash.
-   Easypaisa.
-   Card payment providers.
-   Courier services.
-   SMS providers.

Use provider webhooks with signature verification and idempotency for
payment/shipping events.

------------------------------------------------------------------------

# 11. Recommended Technology Stack

Use a TypeScript-first monorepo.

  -----------------------------------------------------------------------
  Layer                               Technology
  ----------------------------------- -----------------------------------
  Frontend                            React + Vite + TypeScript

  Styling                             Tailwind CSS + shadcn/ui

  Routing                             React Router

  Server state                        TanStack Query

  Small client state                  Zustand where needed

  Forms                               React Hook Form

  Validation                          Zod

  Backend                             Node.js + Express + TypeScript

  Database                            PostgreSQL

  ORM/migrations                      Drizzle ORM

  Authentication                      Supabase Auth

  OAuth                               Google OAuth through Supabase

  Image storage                       Supabase Storage

  Charts                              Recharts

  Unit tests                          Vitest

  UI tests                            React Testing Library

  API integration tests               Supertest

  E2E tests                           Playwright

  Security headers                    Helmet

  Rate limiting                       express-rate-limit

  Distributed rate limiting           Redis-backed limiter if multiple
                                      API instances

  Logging                             Pino

  Error monitoring                    Sentry or equivalent

  Package manager                     pnpm workspaces

  Version control                     Git + GitHub

  CI                                  GitHub Actions

  Frontend deployment                 Cloudflare Pages

  Backend deployment                  Render or Railway

  Database/Auth/Storage               Supabase
  -----------------------------------------------------------------------

Use currently supported stable versions and pin dependencies through the
lockfile. Check compatibility before adding packages.

The Express backend owns business rules and privileged operations.
Supabase is used for PostgreSQL, authentication and storage. Do not
expose the Supabase service-role key to the browser.

------------------------------------------------------------------------

# 12. Database Design

Claude must refine the schema, relationships, constraints and indexes
before implementing migrations.

Suggested domains and tables:

## Users and authorization

-   `profiles`
-   `roles`
-   `user_roles`
-   `addresses`

Supabase Auth owns identity credentials. Profiles store
application-specific customer information. Enforce admin roles on the
backend.

## Products

-   `perfumes`
-   `categories`
-   `perfume_categories`
-   `perfume_images`
-   `perfume_variants`

## Inventory and procurement

-   `inventory_items`
-   `inventory_locations` (optional)
-   `inventory_balances`
-   `inventory_transactions`
-   `suppliers`
-   `purchases`
-   `purchase_items`

## Formulas

-   `perfume_formulas`
-   `formula_items`
-   Optional `formula_size_rules` if a specific product requires
    size-specific rules.

## Shopping and orders

-   `carts`
-   `cart_items`
-   `orders`
-   `order_items`
-   `order_status_history`
-   `payments`
-   `coupons`

## Production

-   `production_batches`
-   `production_consumptions`
-   `production_wastage`
-   `production_quality_checks`

## Business operations

-   `expenses`
-   `notifications`
-   `admin_activity_logs`
-   `business_settings`

## Database requirements

-   UUID primary keys.
-   Foreign keys and appropriate constraints.
-   Indexes for common filters and joins.
-   Decimal/numeric types for money and quantities; never use
    floating-point arithmetic for financial values.
-   Explicit units for inventory quantities.
-   UTC timestamps.
-   Configurable currency, initially PKR.
-   Immutable order-item snapshots.
-   Immutable production formula snapshots.
-   Transactions for reservations and consumption.
-   Soft deletion/archive for historical entities.
-   Unique constraints for idempotency keys and relevant business
    identifiers.
-   Migrations committed to Git.

Avoid storing derived values redundantly unless there is a clear
consistency strategy. If balances are stored for performance, update
them transactionally with the ledger.

------------------------------------------------------------------------

# 13. Backend API Design

Use REST APIs under `/api/v1`. Keep route handlers thin and put business
logic in services.

## Public endpoints

-   `GET /api/v1/perfumes`
-   `GET /api/v1/perfumes/:slug`
-   `GET /api/v1/categories`
-   `GET /api/v1/search`

## Customer endpoints

-   `GET /api/v1/me`
-   `GET /api/v1/cart`
-   `POST /api/v1/cart/items`
-   `PATCH /api/v1/cart/items/:id`
-   `DELETE /api/v1/cart/items/:id`
-   `POST /api/v1/orders`
-   `GET /api/v1/orders`
-   `GET /api/v1/orders/:id`
-   `POST /api/v1/orders/:id/cancel`
-   Address CRUD endpoints as required.

## Admin endpoints

-   `GET /api/v1/admin/dashboard`
-   CRUD `/api/v1/admin/perfumes`
-   CRUD `/api/v1/admin/categories`
-   CRUD `/api/v1/admin/variants`
-   CRUD `/api/v1/admin/inventory-items`
-   CRUD `/api/v1/admin/formulas`
-   `GET /api/v1/admin/orders`
-   `PATCH /api/v1/admin/orders/:id/status`
-   `POST /api/v1/admin/orders/:id/confirm`
-   `POST /api/v1/admin/production/:id/start`
-   `POST /api/v1/admin/production/:id/complete`
-   `GET /api/v1/admin/inventory/transactions`
-   `POST /api/v1/admin/inventory/adjustments`
-   `GET /api/v1/admin/analytics`

These are suggested endpoint groups, not a restriction on better REST
design.

Every endpoint must have:

-   Authentication where required.
-   Authorization.
-   Input validation.
-   Consistent response shape.
-   Correct HTTP status codes.
-   Pagination/filtering where appropriate.
-   Structured error handling.
-   Tests.

------------------------------------------------------------------------

# 14. Security, Rate Limiting and User Handling

Security is mandatory.

## 14.1 Authentication and authorization

-   Supabase Auth for email/password and Google OAuth.
-   Verify access tokens on the backend.
-   Use secure session handling.
-   Support logout and token/session revocation.
-   Enforce roles and permissions on every protected backend route.
-   Do not rely on frontend route guards.
-   Customers cannot access admin APIs.
-   Use least-privilege roles for staff and administrators.
-   Do not allow users to assign themselves admin roles.

## 14.2 Suggested initial rate limits

These are starting configuration values and must be adjusted after
observing real traffic.

  Endpoint group     Initial suggested limit
  ------------------ ---------------------------------
  Public catalogue   120 requests/minute/IP
  Product details    120 requests/minute/IP
  Search             40 requests/minute/IP
  Login failures     5 failed attempts/15 minutes/IP
  Registration       5 attempts/hour/IP
  Password reset     3 attempts/hour/IP
  Checkout           5 attempts/15 minutes/user
  Admin APIs         120 requests/minute/user

Implement:

-   Separate limits per route group.
-   Standard rate-limit headers.
-   HTTP 429 responses with a safe retry indication.
-   Configurable limits through environment/configuration.
-   Correct trusted-proxy configuration.
-   Redis-backed distributed limits when running multiple backend
    instances.
-   Account-based abuse controls for login and checkout.
-   Monitoring for unusual traffic.

Avoid permanently locking out legitimate users merely because several
customers share a public IP. Use layered IP and account controls.

## 14.3 API and application security

Use:

-   Helmet.
-   Strict CORS allowlist.
-   Zod validation.
-   Parameterized SQL/ORM queries.
-   Request body size limits.
-   File type, size and content validation for uploads.
-   Secure error responses that do not leak secrets or stack traces.
-   Request IDs and structured logs.
-   API versioning.
-   HTTPS in production.
-   CSRF protection where cookie-based authentication requires it.
-   Secure cookie settings where cookies are used.
-   Dependency and vulnerability checks.

Never expose:

-   Supabase service-role key.
-   Database credentials.
-   Payment secrets.
-   Internal formulas.
-   Supplier costs.
-   Admin-only financial data.

## 14.4 Concurrency and user handling

Support multiple simultaneous customers, orders and authorized staff.

Use database constraints, transactions, row locks or safe atomic
operations to prevent:

-   Double reservation.
-   Double chemical deduction.
-   Negative inventory.
-   Duplicate orders from retried checkout requests.
-   Lost updates during concurrent admin edits.
-   Unauthorized state transitions.

------------------------------------------------------------------------

# 15. UI/UX Design Requirements

## Customer storefront

Premium, editorial, minimal and elegant. Suggested colors:

-   Warm cream.
-   Charcoal/black.
-   Muted gold.
-   Soft beige.
-   White.

Use high-quality product photography, clear typography, consistent
spacing and subtle animation. Avoid excessive gradients and unnecessary
motion.

## Admin dashboard

Professional and information-dense, with:

-   Sidebar navigation.
-   Dashboard cards.
-   Searchable/filterable tables.
-   Forms and validation.
-   Confirmation dialogs for destructive actions.
-   Inventory transaction views.
-   Production workflow screens.
-   Responsive charts.
-   Loading, empty and error states.

Both interfaces must work on mobile, tablet and desktop.

Accessibility requirements:

-   Semantic HTML.
-   Keyboard navigation.
-   Visible focus states.
-   Accessible labels.
-   Sufficient contrast.
-   Useful error messages.

------------------------------------------------------------------------

# 16. Configurability and Maintainability

The owner must be able to manage normal business settings without
source-code changes.

Admin-configurable values should include:

-   Perfumes.
-   Descriptions.
-   Images.
-   Categories.
-   Bottle sizes.
-   Prices.
-   Discounts.
-   Chemical records.
-   Formula definitions and versions.
-   Inventory thresholds.
-   Delivery charges.
-   Business contact details.
-   Homepage banners.
-   Social links.
-   Supported payment methods where configured.

Do not hardcode these business values.

However, core security rules, inventory invariants, permission checks
and valid state transitions must remain protected in backend code. Do
not allow an admin setting to bypass these controls.

Implement independent backend modules/services for:

-   Pricing.
-   Formula calculations.
-   Inventory.
-   Reservations.
-   Production.
-   Orders.
-   Notifications.
-   Analytics.

Document how an authorized admin can add a perfume, size, chemical,
formula, category or price without editing source code.

------------------------------------------------------------------------

# 17. Suggested Repository Structure

Use a pnpm monorepo. This is a proposed structure; refine it if needed
and document any changes.

``` text
khas-scents/
├── apps/
│   ├── web/
│   │   ├── src/
│   │   │   ├── components/
│   │   │   ├── features/
│   │   │   │   ├── auth/
│   │   │   │   ├── products/
│   │   │   │   ├── cart/
│   │   │   │   ├── checkout/
│   │   │   │   ├── orders/
│   │   │   │   ├── admin/
│   │   │   │   ├── inventory/
│   │   │   │   └── production/
│   │   │   ├── pages/
│   │   │   ├── hooks/
│   │   │   ├── lib/
│   │   │   ├── routes/
│   │   │   ├── stores/
│   │   │   └── styles/
│   │   └── tests/
│   └── api/
│       ├── src/
│       │   ├── config/
│       │   ├── middleware/
│       │   ├── modules/
│       │   │   ├── auth/
│       │   │   ├── products/
│       │   │   ├── orders/
│       │   │   ├── inventory/
│       │   │   ├── formulas/
│       │   │   ├── production/
│       │   │   ├── payments/
│       │   │   ├── analytics/
│       │   │   └── notifications/
│       │   ├── database/
│       │   ├── services/
│       │   ├── utils/
│       │   └── app.ts
│       └── tests/
├── packages/
│   ├── shared/
│   ├── validation/
│   └── types/
├── supabase/
│   ├── migrations/
│   ├── seed.sql
│   └── config.toml
├── docs/
│   ├── PROJECT_SPECIFICATION.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_DOCUMENTATION.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── TESTING.md
│   ├── SECURITY.md
│   ├── DEPLOYMENT.md
│   ├── CONFIGURATION_GUIDE.md
│   ├── DECISIONS.md
│   ├── CHANGELOG.md
│   ├── AI_HANDOVER.md
│   └── testing/
├── scripts/
├── .env.example
├── .gitignore
├── package.json
├── pnpm-workspace.yaml
├── docker-compose.yml
└── README.md
```

------------------------------------------------------------------------

# 18. Mandatory Project Documentation and AI Handover

The repository must explain its own current state so that a different AI
agent or developer can continue without requiring the owner to repeat
previous work.

Create and maintain:

  -----------------------------------------------------------------------
  File                                Purpose
  ----------------------------------- -----------------------------------
  `README.md`                         Overview, setup, commands,
                                      architecture links and instructions
                                      for every agent

  `docs/PROJECT_SPECIFICATION.md`     Business and functional
                                      requirements

  `docs/ARCHITECTURE.md`              Application architecture and module
                                      boundaries

  `docs/DATABASE_SCHEMA.md`           Tables, relationships, constraints
                                      and migrations

  `docs/API_DOCUMENTATION.md`         API endpoints, authentication and
                                      examples

  `docs/IMPLEMENTATION_PLAN.md`       Phases, tasks and completion status

  `docs/TESTING.md`                   Test strategy and exact commands

  `docs/SECURITY.md`                  Security controls and threat
                                      considerations

  `docs/DEPLOYMENT.md`                Environments and deployment
                                      procedure

  `docs/CONFIGURATION_GUIDE.md`       How to configure business data
                                      through the admin

  `docs/DECISIONS.md`                 Important technical/business
                                      decisions and rationale

  `docs/CHANGELOG.md`                 Meaningful changes by
                                      session/release

  `docs/AI_HANDOVER.md`               Exact current state and next task
  -----------------------------------------------------------------------

## 18.1 README instructions

At the top of README, include a prominent instruction similar to:

> Before making changes, read this README, the project specification and
> AI handover documentation. Inspect the actual repository and current
> Git state. Continue from the next documented task instead of
> rebuilding completed features.

README must include:

-   Project overview.
-   Business model.
-   Technology stack.
-   Prerequisites.
-   Installation.
-   Environment setup.
-   Development commands.
-   Test commands.
-   Build commands.
-   Migration/seed commands.
-   Deployment instructions.
-   Documentation index.
-   AI-agent workflow.

## 18.2 AI_HANDOVER.md template

Maintain this file after every meaningful work session:

``` markdown
# Khas Scents — AI Agent Handover

## Last Updated
## Current Project Status
## Current Phase
## Completed Features
## Work In Progress
## Next Recommended Task
## Pending Tasks
## Known Bugs and Risks
## Architecture Decisions
## Database Migration Status
## Tests Executed
## Tests Passing
## Tests Failing
## Build Status
## Files Created
## Files Modified
## Commands Executed
## Deployment Status
## Important Warnings
## Instructions for Next Agent
```

Be factual and concise. Do not claim success without test/build
evidence.

## 18.3 IMPLEMENTATION_PLAN.md

Use checkboxes and update them only when acceptance criteria pass.

Suggested phases:

-   [ ] Phase 0 --- Repository inspection and planning.
-   [ ] Phase 1 --- Monorepo, tooling and database foundation.
-   [ ] Phase 2 --- Authentication and authorization.
-   [ ] Phase 3 --- Customer storefront.
-   [ ] Phase 4 --- Product, categories and variant management.
-   [ ] Phase 5 --- Cart and checkout.
-   [ ] Phase 6 --- Order management.
-   [ ] Phase 7 --- Chemical and raw-material inventory.
-   [ ] Phase 8 --- Formula engine and formula versioning.
-   [ ] Phase 9 --- Reservations and production consumption.
-   [ ] Phase 10 --- Production management.
-   [ ] Phase 11 --- Sales and financial analytics.
-   [ ] Phase 12 --- Notifications and integrations.
-   [ ] Phase 13 --- Security and performance hardening.
-   [ ] Phase 14 --- Full testing and deployment.

Each phase must list scope, tasks, dependencies, acceptance criteria,
tests and documentation updates.

## 18.4 CHANGELOG.md

Record meaningful changes with:

-   Date.
-   Phase/task.
-   Features added.
-   Bugs fixed.
-   Database/migration changes.
-   API changes.
-   Tests executed and results.
-   Known limitations.

## 18.5 Mandatory workflow for every AI agent

Every agent must:

1.  Read README.
2.  Read project specification.
3.  Read AI handover.
4.  Read implementation plan.
5.  Inspect the actual code and Git status.
6.  Check recent commits and migrations.
7.  Identify the next incomplete task.
8.  Implement a focused change.
9.  Run relevant tests.
10. Fix regressions.
11. Update documentation.
12. Update AI handover.
13. Report exact results and next task.

If documentation conflicts with the actual code, inspect the code, tests
and migrations, resolve the discrepancy, and update documentation. Never
blindly trust stale handover notes.

## 18.6 Mandatory end-of-session report

Every agent must finish a meaningful work session with:

``` text
KHAS SCENTS — DEVELOPMENT REPORT

1. TASK COMPLETED
2. FILES CREATED
3. FILES MODIFIED
4. DATABASE CHANGES
5. API CHANGES
6. TESTS EXECUTED
7. TEST RESULTS
8. BUILD STATUS
9. KNOWN ISSUES
10. DOCUMENTATION UPDATED
11. GIT COMMIT, IF CREATED
12. NEXT RECOMMENDED TASK
13. EXACT COMMAND OR INSTRUCTIONS TO CONTINUE
```

Never claim that tests, builds, deployment or commits succeeded unless
they actually did.

------------------------------------------------------------------------

# 19. Testing Strategy

A feature is not complete merely because its UI renders.

## 19.1 Tools

-   Vitest: unit tests.
-   React Testing Library: component tests.
-   Supertest: API tests.
-   Playwright: browser end-to-end tests.
-   PostgreSQL test database: integration and transaction tests.
-   Sentry or equivalent: production error monitoring.

## 19.2 Unit tests

Test:

-   Price calculations.
-   Discount calculations.
-   Bottle-size calculations.
-   Formula scaling.
-   Required chemical quantities.
-   Remaining stock.
-   Production capacity.
-   Order totals.
-   Estimated cost and profit.

## 19.3 Critical inventory test scenarios

### Test A --- Single chemical

-   Physical stock: 100ml.
-   Formula requirement: 5ml per 100ml finished perfume.
-   Production: 2 bottles of 100ml.

Expected: - Consumption: 10ml. - Remaining physical stock after issue:
90ml.

### Test B --- Multiple chemicals

-   Chemical A stock: 100ml; requirement: 5ml per bottle.
-   Chemical B stock: 200ml; requirement: 10ml per bottle.
-   Production: 3 bottles.

Expected: - A consumption: 15ml; remaining: 85ml. - B consumption: 30ml;
remaining: 170ml.

### Test C --- Insufficient stock

-   Required: 50ml.
-   Available: 20ml.

Expected: - Production rejected. - No stock deducted. - No partial
reservation or transaction left behind.

### Test D --- Duplicate production request

Submit the same production-start operation twice.

Expected: - Materials deducted/issued only once. - Retry safely returns
the prior result or a clear conflict response.

### Test E --- Formula versioning

-   Create Formula V1.
-   Start production using V1.
-   Create Formula V2.
-   Inspect the earlier production.

Expected: - Earlier production still references V1. - New production
uses V2.

### Test F --- Concurrent production

Two orders attempt to reserve or consume the same limited stock
simultaneously.

Expected: - Only operations with sufficient stock succeed. - No negative
inventory. - No lost updates.

### Test G --- Cancellation before production

-   Confirm order and reserve materials.
-   Cancel before production.

Expected: - Reservation released. - Physical stock unchanged.

### Test H --- Actual usage differs from planned usage

-   Planned material issue is recorded at production start.
-   Actual consumption and wastage are recorded at completion.

Expected: - Difference is reconciled with auditable transactions. - No
double deduction. - Physical balance matches the documented accounting
model.

## 19.4 End-to-end tests

Use Playwright to test:

1.  Customer visits homepage without login.
2.  Customer browses and searches perfumes.
3.  Customer selects a custom size.
4.  Customer adds products to cart.
5.  Customer authenticates.
6.  Customer enters required phone and delivery details.
7.  Customer completes checkout.
8.  Admin signs in.
9.  Admin sees the order.
10. Admin confirms the order.
11. Materials are reserved.
12. Admin starts production.
13. Chemical stock is issued/deducted exactly once.
14. Admin completes production and records actual usage.
15. Customer sees the updated order status.

## 19.5 Acceptance rules

Before release:

-   No critical test failures.
-   No TypeScript errors.
-   No unresolved production build errors.
-   No negative inventory.
-   No duplicate material consumption.
-   No unauthorized admin access.
-   No incorrect historical order totals.
-   No critical browser console errors.
-   Critical E2E flows pass.
-   Documentation and handover are current.

------------------------------------------------------------------------

# 20. Development Quality and Git Workflow

Configure:

-   ESLint.
-   Prettier.
-   TypeScript strict mode.
-   Environment variable validation.
-   Consistent error handling.
-   Structured logging.
-   Automated tests.
-   GitHub Actions CI.

Use focused commits, for example:

``` bash
git commit -m "chore: initialize monorepo"
git commit -m "feat: implement customer authentication"
git commit -m "feat: add perfume catalogue"
git commit -m "feat: implement dynamic perfume variants"
git commit -m "feat: add order management"
git commit -m "feat: implement chemical inventory"
git commit -m "feat: add formula calculation engine"
git commit -m "feat: implement production consumption"
git commit -m "test: cover inventory concurrency scenarios"
```

Do not combine unrelated work in one commit. Do not commit secrets or
`.env` files.

------------------------------------------------------------------------

# 21. Deployment and Environment

Recommended initial deployment:

  Service                 Platform
  ----------------------- ----------------------------------------------
  Customer website        Cloudflare Pages
  Admin dashboard         Same React application with protected routes
  Backend API             Render or Railway
  Database                Supabase PostgreSQL
  Authentication          Supabase Auth
  Product image storage   Supabase Storage
  Source control          GitHub
  CI/CD                   GitHub Actions

Use separate development, test and production environments.

Create `.env.example` files containing variable names but no real
secrets. Example variables (include only those actually used):

``` env
NODE_ENV=development
PORT=4000

DATABASE_URL=

SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

FRONTEND_URL=
API_URL=
CORS_ORIGINS=

REDIS_URL=
EMAIL_API_KEY=
SENTRY_DSN=
```

Requirements:

-   Never commit real credentials.
-   Validate required environment variables at startup.
-   Keep service-role and database secrets backend-only.
-   Configure Supabase redirect URLs.
-   Configure Google OAuth.
-   Configure CORS.
-   Apply migrations safely.
-   Configure storage access policies.
-   Configure production logging and error monitoring.
-   Test authentication, checkout and inventory transactions in
    production.
-   Deploy Express separately; do not assume Cloudflare Pages hosts a
    persistent Express server.

------------------------------------------------------------------------

# 22. Implementation Roadmap

Implement in this order, adjusting only when dependencies justify it.

  Phase   Deliverable
  ------- ------------------------------------------------------------------
  0       Repository inspection, requirements review and architecture plan
  1       Monorepo, tooling, database foundation and CI
  2       Supabase Auth, Google OAuth and role authorization
  3       Customer homepage and catalogue
  4       Product, category, image and dynamic variant management
  5       Cart, checkout and customer addresses
  6       Order management and order status history
  7       Chemical/raw-material inventory and transaction ledger
  8       Formula engine, scaling and versioning
  9       Reservations, production start and consumption
  10      Production batches, quality checks and reconciliation
  11      Sales, costs and financial analytics
  12      Email, WhatsApp link and future integration boundaries
  13      Security, performance and accessibility hardening
  14      Full regression/E2E testing and deployment

For every phase:

1.  Define the scope and dependencies.
2.  Implement backend and database changes.
3.  Implement frontend changes.
4.  Write tests.
5.  Run tests and fix failures.
6.  Run lint, typecheck and build.
7.  Review security and edge cases.
8.  Update documentation and handover.
9.  Commit the work.

Do not proceed past a critical failing prerequisite.

------------------------------------------------------------------------

# 23. Final Acceptance Checklist

The application is not considered ready until all applicable items are
implemented and verified:

-   [ ] Customers can browse without registering.
-   [ ] Customers can authenticate using email/password.
-   [ ] Google login works.
-   [ ] Customers must authenticate before checkout.
-   [ ] Phone number is required for orders.
-   [ ] Admin can add and manage perfumes.
-   [ ] Admin can create custom sizes such as 40ml.
-   [ ] Admin can set independent prices for each size.
-   [ ] Customers can add multiple products to cart.
-   [ ] Customers can place and view orders.
-   [ ] Admin can manage order status.
-   [ ] Admin can add multiple chemicals to a formula.
-   [ ] Admin can create, edit, duplicate and version formulas.
-   [ ] Both per-bottle and per-batch formulas work.
-   [ ] Admin can manage physical and reserved inventory.
-   [ ] Materials are reserved at confirmation.
-   [ ] Chemical consumption is recorded when production starts.
-   [ ] Insufficient inventory prevents production.
-   [ ] Duplicate requests cannot double-deduct stock.
-   [ ] Concurrent operations cannot create negative inventory.
-   [ ] Formula changes do not alter historical production.
-   [ ] Production actual usage and wastage can be reconciled.
-   [ ] Inventory transaction history is auditable.
-   [ ] Admin can view sales and financial reports.
-   [ ] Rate limiting and backend authorization work.
-   [ ] Automated unit, integration and E2E tests pass.
-   [ ] Application works on desktop and mobile.
-   [ ] README and AI handover documentation are current.

------------------------------------------------------------------------

# 24. First Task for Claude Code

After reading this document, do not attempt to implement the entire
application immediately.

Your first response must report:

1.  Repository inspection findings.
2.  Existing code/features, if any.
3.  Proposed architecture.
4.  Database design approach.
5.  Identified technical risks and unresolved questions.
6.  Development phases and dependencies.
7.  Exact Phase 0 and Phase 1 tasks.

Then create/update the project documentation and begin Phase 0.

If the repository is empty, prepare the monorepo foundation. If it
already contains code, adapt the existing project carefully.

At the end of the session, update `README.md`,
`docs/IMPLEMENTATION_PLAN.md`, `docs/CHANGELOG.md` and
`docs/AI_HANDOVER.md` as appropriate, run the relevant checks and
provide the mandatory development report.

**Primary goal:** Deliver a complete, secure, maintainable, configurable
and tested Khas Scents platform. Prioritize business correctness,
inventory integrity, security and maintainability over speed or visual
appearance alone.
