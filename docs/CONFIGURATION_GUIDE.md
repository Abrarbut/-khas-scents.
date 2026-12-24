# Khas Scents — Business Configuration Guide

Everything below is managed in the admin dashboard (`/admin`). No code
changes are needed. Sections are filled in as each feature ships.

## Add a perfume

1. Admin → Perfumes → **New perfume**.
2. Enter name, descriptions, fragrance family and notes; choose categories.
3. Upload images (JPEG/PNG/WebP, max 5 MB each); pick the primary image.
4. Add sizes (see below), then toggle **Active** to publish.

## Add a bottle size / price

1. Open the perfume → **Sizes**.
2. **Add size**: pick a preset (5/10/30/50/100 ml) or type any ml value
   (e.g. 40).
3. Set the label, price, optional discount price, minimum and optional
   maximum order quantity.
4. Disable a size with the **Active** switch; past orders keep their
   original size and price.

## Add a chemical or packaging material

1. Admin → Inventory → **New item**: SKU, name, type, unit (ml, l, g, kg,
   unit), low-stock threshold.
2. Record stock through **Purchases** (preferred) or an **Adjustment**
   with a reason. Stock is never edited directly.

## Create or change a formula

1. Admin → Formulas → choose perfume → **New version**.
2. Pick the mode: _per bottle_ (e.g. per 100 ml bottle) or _per batch_
   (e.g. per 1000 ml batch) and the reference output quantity.
3. Add ingredient lines (inventory item + quantity per reference output).
4. **Activate** the version. Earlier versions stay in history; orders
   already confirmed keep the version they were reserved with.

## Packaging per size

Open a size → **Packaging** and add e.g. 1 × "50 ml bottle", 1 × "cap",
1 × "box". These are reserved and issued with the formula.

## Categories

Admin → Categories: create, rename, reorder, deactivate.

## Delivery charges

Admin → Settings → Delivery: default charge, per-city charges, optional
free-delivery threshold.

## Coupons

Admin → Marketing → Coupons: percentage or fixed, dates, usage limits.

## Business details

Admin → Settings → Business: contact phone, WhatsApp number, email,
address, social links, bank transfer details, enabled payment methods.

## Banners and testimonials

Admin → Marketing → Banners / Testimonials.
