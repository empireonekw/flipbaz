@AGENTS.md

# Flip Baz: project requirements

Flip Baz is a membership-based sourcing and fulfilment platform for online sellers in
Pakistan. Products are sourced worldwide (leather goods, sportswear, fitness gear, accessories
and more) and shipped to buyers in Pakistan and abroad. The office is in Bahawalpur.
Sellers pay a monthly membership to see the catalog with prices, list our products on
their own stores (Daraz, Shopify, Instagram/Facebook, eBay, Etsy, Amazon) without holding
stock, and when they make a sale they place the order with us and pay for it. We make it,
quality-check it and ship it to their customer.

The model is similar to nova-bazaar.com, but ALL branding, wording, logo and design must be
original. Never copy their text or assets.

## Tech stack (hard rules)
- Next.js (App Router, v16) in **JavaScript only**: `.js` / `.jsx`. NO TypeScript, no
  `.ts/.tsx`, no `tsconfig.json`. `jsconfig.json` provides the `@/*` alias.
- Tailwind CSS v4.
- MongoDB Atlas + Mongoose. Connection string ONLY from `process.env.MONGODB_URI`
  (in `.env.local`). Never hardcode, print, log, or commit it. `lib/db.js` caches the
  connection across hot reloads / serverless invocations.
- `.gitignore` must include `.env*.local`.
- Auth: email + password (bcrypt), httpOnly cookie session holding a JWT signed with `jose`.
  Roles: `BUYER` (members: membership, catalog with prices, orders for their own customers, `/dashboard`),
  `SELLER` (lists their own products, free for now, and ships the orders for them, `/seller`), `ADMIN`.
  Sign-up asks "Buyer or Seller". "Continue with Google" (`lib/auth/google.js`, routes `app/auth/google/`,
  env GOOGLE_CLIENT_ID/SECRET; hidden when unset): known Google id or email → signed in (email accounts get
  `googleId` linked); new people finish on `/signup/google` (same form, no email/password). Every BUYER and
  SELLER needs a phone: `requireBuyer`/`requireSeller` send accounts without one to `/account/phone`. Members were called sellers before; `npm run migrate:buyers`
  (run by `scripts/deploy.sh`) converts old data (role SELLER → BUYER, field `seller` → `buyer`).
- Validation: zod. Mutations via Server Actions or route handlers.
- JSDoc on key functions and models.
- Image uploads go through ONE storage helper (`lib/storage.js`): saved to `storage/uploads`
  (not /public: `next start` 404s files added to /public after build) and served by the
  `/uploads/[folder]/[name]` route; payment screenshots are owner/admin only. The module is swappable
  for Cloudinary/S3 later. Admin product forms also take photo links (`lib/admin/photo-links.js`): photo
  addresses and public Drive/Dropbox folders, not shop pages (eBay blocks and forbids it).
- Light/dark toggle, fully responsive, mobile-first (most users are on phones).
- Loading feedback is site-wide (`lib/top-line.js`, started by `instrumentation-client.js`): page changes and
  Server Actions show a line at the top until no loading blocks are left, and the clicked button gets
  `data-busy` (pressed in, locked). Nothing to add per button; keep skeletons as `animate-pulse bg-surface-2`.
  It also retries page loads and the login form when the connection drops; other Server Actions are never
  resent (`SAFE_TO_RESEND`), and `app/error.js` shows a connection message instead.
- Currency PKR, formatted `Rs 1,500` (`lib/format.js`).
- Real-time: Socket.IO on a custom server (`server.js` + `lib/socket-server.js`). `npm run dev` /
  `npm start` run it (plain `next dev` works but without live chat). Needs a long-running Node
  host (no serverless). Chat data: `lib/chat.js`; live pushes from app code: `lib/realtime.js`.
- Admin → System health (`/admin/system`): `server.js` times every request via `lib/monitor/metrics.js`
  (in memory, last 5 min, resets on restart; also keeps the last server errors/warnings). Areas and
  map layout live in `lib/monitor/topology.js`; service checks + statuses in `lib/monitor/health.js`;
  the page polls `/admin/system/data` (admin only, not counted as traffic) every 5 s.
- Admin → Products has two tabs: ours (`Product.seller` null) and sellers' (`?seller=sellers`, or one seller's id).
  Sheet import (Excel/CSV/Google Sheet) is one module, `lib/admin/product-import.js`, with `owner` = "flipbaz"
  (`/admin/products/import`) or a seller's id (`/admin/sellers/[id]/import`); it never touches the other side's SKUs.
  Both tabs use the sellers' product cards. Ticked products (`components/admin/products/ProductSelection.jsx`) are deleted
  after the admin types their password (`checkAdminPassword`, `lib/auth/admin-password.js`); ordered ones are only hidden.
- Buyer app: sidebar shell in `app/dashboard/layout.js` (`components/dashboard/shell/`; the
  menu calls `/dashboard/catalog` "Inventory" and `/dashboard/services` "Store management"); Home
  data in `lib/buyer.js`; Updates feed = `Notification` model via `lib/notifications.js`.
- Seller app (`app/seller/`, same shell with `area="seller"`): data in `lib/seller.js`. Sign-up
  asks no ID; sellers use their dashboard right away, but adding/editing products needs an
  APPROVED identity check (`lib/seller-verification.js`, `/seller/verify`): CNIC or driving
  licence (front + back) or passport (photo page), then a live selfie, then admin review in
  Admin → Sellers. A seller's products have `Product.seller` and start
  `reviewStatus: PENDING`; the admin approves/rejects them in Admin → Product reviews
  (`/admin/reviews`, `reviewProduct` in `lib/admin/products.js`). Editing title, description,
  prices, category or photos sends it back to review. Every buyer-facing product query must use
  `LIVE_PRODUCT` (active + not PENDING/REJECTED; missing reviewStatus = approved).
  An order holds products of ONE shipper (Flip Baz or one seller, `Order.seller`). After the admin
  approves the buyer's payment, the seller must confirm (`sellerConfirmedAt`) or decline with a
  reason (`sellerRespondToOrder` in `lib/admin/orders.js`); a decline cancels it and sets
  `refundDue`, and the admin records the refund on the order page. Confirmed orders move forward
  to SHIPPED/DELIVERED with courier + tracking (no cancelling). Admin → Sellers lists them.
- Order flow (all orders): the buyer pays first (PENDING_PAYMENT); approval = "Placed"
  (CONFIRMED) → In production → Quality check (QC_PASSED) → Shipped → Delivered, one step at a
  time. Quality check is reached only by uploading a QC video (`lib/qc.js`, raw-body upload to
  `app/api/qc-video/[orderId]`, up to 50 MB, streamed to `storage/uploads/qc`; that path is
  excluded from proxy.js because proxy buffers max 10 MB, and nginx allows 55m there). The
  shipper uploads it (seller for their orders, admin for Flip Baz's); the buyer approves it or
  asks for a remake (back to In production, no new payment). Sellers ship only after approval;
  admins can ship without it with a note. `OrderProgress` shows the 5 steps.
- Money: every order carries Flip Baz's fixed service charge (`Order.serviceCharge`,
  `SERVICE_CHARGE` in `lib/pricing.js`, env NEXT_PUBLIC_SERVICE_CHARGE, default 299) as its own
  line: total = subtotal + service charge + shipping. Buyers pay Flip Baz. Sellers get their full
  product price + shipping: `Order.sellerEarning` is fixed at payment approval
  (`lib/marketplace.js`; older orders may carry a % commission). On delivery `payoutAvailableAt` = delivery +
  SELLER_PAYOUT_HOLD_DAYS (default 7). Sellers set a payout account and see totals on
  `/seller/earnings`; the admin pays due sellers in Admin → Seller payouts (`/admin/payouts`,
  `lib/payouts.js`), which creates a `SellerPayout` and claims the orders so nothing is paid twice.
  `npm run migrate:marketplace` (run by `scripts/deploy.sh`) backfills older orders.

## Models (timestamps: true on all)
- User: name, email (unique, indexed), phone, whatsapp, city, passwordHash, role, storeName, sellerSince
- Plan: name, months (1/3/6/12), pricePerMonth, totalPrice, isRecommended, active
- Membership: user, plan, startsAt, endsAt, status (PENDING/ACTIVE/EXPIRED)
- Payment: user, purpose (MEMBERSHIP/ORDER), amount, method (JAZZCASH/EASYPAISA/BANK_TRANSFER),
  transactionId, screenshotUrl, status (PENDING/APPROVED/REJECTED), adminNote
  (+ membership/order back-refs)
- Category: name, slug (unique), image, shipsTo[], shipsFrom, shippingFee
- Shipping: normal price per zone in Admin → Shipping (`getShippingFees` in `lib/settings.js`; env = fallback). A rule
  (shipsTo[] empty = everywhere, shipsFrom empty = Bahawalpur / the seller's city, shippingFee PKR per order) can sit on
  `Product.shipping`, `User.shopShipping` (seller, `/seller/shipping`) or the category; the first one found counts
  as a whole (`shippingOf` in `lib/shipping.js`). One box edits all of them (`components/shipping/ShippingFields.jsx`,
  read with `parseShipping`). `buildItems` in `lib/orders.js` enforces them; one order = one origin.
- Product: seller (null = Flip Baz), title, slug (unique), description, category, images[], sku, costPrice (what the
  buyer pays), suggestedRetailPrice, sizes[], colors[], processingDays, active.
  Text index on title/description. Profit estimate = suggestedRetailPrice − costPrice − shipping
- Order: buyer (the member who placed it), seller (SELLER who ships it, null = Flip Baz), items[] (product, title snapshot, qty, variant, unitPrice), customerName,
  customerPhone, address, city, marketplace, marketplaceOrderRef, serviceCharge, shippingFee, total, payment,
  status (PENDING_PAYMENT → CONFIRMED → IN_PRODUCTION → QC_PASSED → SHIPPED → DELIVERED, or
  CANCELLED), courier, trackingNumber, notes, statusHistory[] (status, note, changedBy, at),
  sellerConfirmedAt, declineReason, refundDue/refundedAt/refundNote, sellerEarning
  (items, commission (0 now), shipping, net), payoutAvailableAt, payout,
  qc (video, uploadedAt, uploadedBy, status WAITING/APPROVED/REMAKE, note, decidedAt, rounds)
- SellerPayout: seller, orders[], amount, commission, method, account snapshot, reference, note,
  paidBy, paidAt (User also has payoutAccount; Product has reviewStatus/reviewNote/submittedAt/reviewedAt)
- ContactMessage: name, email, phone, message, read

## Public pages
1. Landing (section order follows the reference model, wording/design our own): hero (sell
   products from around the world without holding stock) with photo collage, marketplace strip,
   who it's for (4 cards with links), how it works on a dark band (Join → List → Get an order →
   We deliver), 8 member benefits, locked catalog preview (image + category + title + lock),
   "doing it yourself vs. with Flip Baz" table, team/contact block with WhatsApp, FAQ, pricing,
   final CTA band, footer.
2. PRODUCTS ARE LOCKED until the plan is ACTIVE. Non-members (guest, no plan, pending, expired)
   only get a teaser (title, category, ONE photo) from `lib/catalog.js` (`shapeProduct`
   allow-list; `listProducts` throws for them). `/catalog` and `/dashboard/catalog` show the
   unlock panel + 8 teaser tiles (`components/catalog/LockedCatalog.jsx`), no search/filter.
   Members get the full grid with category filter, search, sort, prices, profit, downloads.
3. `/catalog/[slug]`: members get gallery, description, options, cost price, suggested price,
   profit estimate, "copy listing text", "Order this for a customer"; non-members get
   `LockedProduct` (one photo + title + unlock panel).
4. `/pricing`, `/how-it-works`, `/help` (FAQ accordion), `/contact` (form saved to DB + WhatsApp
   link), `/privacy`, `/terms`, `/refund-policy` (placeholder legal text).
5. `/signup`, `/login`, `/forgot-password` → emailed one-time link → `/reset-password`
   (`lib/auth/password-reset.js`: hash + expiry on `User.passwordReset`, 30 min, signs out everywhere).
   All email goes through `lib/email.js` (SMTP, env EMAIL_*; unset = the page offers WhatsApp).

## Membership and payments (manual, Pakistan-style)
- After signup the seller picks a plan, sees our JazzCash/EasyPaisa/bank details (env/config),
  submits transaction ID + screenshot.
- Membership stays PENDING until an admin approves the payment; approval activates it with the
  correct end date. Clear banners for pending/expired.
- Expired members lose price visibility and ordering but keep order history.
- Payment logic lives in ONE module (`lib/payments/`) so JazzCash/EasyPaisa/Safepay APIs can be
  plugged in later.

## Seller dashboard (`/dashboard`)
Membership status, days left, renew; place order (product/variant/qty, end-customer details,
total, payment proof); orders list with status badges, filters, courier + tracking, status
timeline; profile settings.

## Admin panel (`/admin`, ADMIN only)
Stats via aggregation (active members, pending payments, orders by status, revenue this month);
products + categories CRUD with multi-image upload and active toggle; plans CRUD; payments queue
(view screenshot, approve/reject with note); members (search, view membership/orders, extend or
deactivate); orders (filter, update status → statusHistory, courier + tracking); contact inbox.

## Security / data rules
- Protect routes with proxy (Next 16's renamed middleware) AND server-side role checks.
- NEVER send member-only product data (description, options, sku, costPrice, profit, extra
  photos) to non-members: strip it server-side (`lib/catalog.js`), not just in the UI.
- Convert Mongoose docs to plain objects (`.lean()` + stringify ObjectIds, see `lib/serialize.js`)
  before passing to client components.
- Abuse controls live in `lib/security/` (config, ip, limiter, guard, log). `server.js` sets the
  trusted client-IP header (`x-flipbaz-client-ip`, client copies stripped; X-Forwarded-For only
  with TRUST_PROXY_HOPS). `proxy.js` applies per-IP limits + blocks; every mutating Server Action
  adds its own `checkLimit`. An IP using more than IP_MAX_ACCOUNTS (default 3) accounts in the
  window is blocked (persisted in `SecurityBlock`; Admin → Security to unblock).
- `/admin` answers 404 to non-admins. Sessions carry `ver`; bump `User.sessionVersion` to sign a
  user out everywhere (done on password change and account disable).
- Log errors with `logError()` (name/code/message only), return `GENERIC_ERROR` to users; validate
  every id with `assertId`/ObjectId checks; echo back only allow-listed form fields.

## Seed (`npm run seed` → `scripts/seed.js`)
Flip Baz uses the database named in MONGODB_URI (optional MONGODB_DB override; `lib/db.js`).
That database is Flip Baz-only. The seed refuses to run if it contains any collection
Flip Baz does not own (`scripts/seed-guard.js`). Never add an override for this.
1 admin (ADMIN_EMAIL/ADMIN_PASSWORD from `.env.local`), 1 demo seller with an active
membership, 4 plans (1/3/6/12 months, discounted, 3-month recommended), 4 categories, ~16
products with locally generated SVG placeholders. The seed clears and refills ONLY Flip Baz's
own collections. NEVER drop the whole database.

## Deliverables
- `.env.example` with placeholders only (MONGODB_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD,
  payment account details, WhatsApp number).
- README: setup, seed, deploy (Vercel + MongoDB Atlas, incl. allowing Vercel IPs in Atlas
  Network Access).
- Clean, modern, trustworthy design with a distinctive Flip Baz identity. Accessible: labels,
  focus states, contrast.

## How we work
Build in phases: (1) models + db + seed → (2) auth → (3) public pages + catalog gating →
(4) membership/payments → (5) seller dashboard/orders → (6) admin → (7) polish.
After each phase: `npm run build` and `npm run lint`, fix all errors, then STOP (do NOT
commit: the user makes all git commits themselves)
and wait for the user to say "continue".
Final step: test full flow (sign up → choose plan → submit payment → admin approves → seller
sees prices → places order → admin moves to SHIPPED with tracking → seller sees it) and report
anything unfinished.

## Folder structure
```
app/
  (public)/            landing, catalog, pricing, how-it-works, help, contact, legal pages
  (auth)/              login, signup, forgot-password
  dashboard/           seller area (membership, orders, new order, profile)
  admin/               admin panel (stats, products, categories, plans, payments, members, orders, messages)
  api/                 route handlers (uploads, image downloads) where Server Actions don't fit
components/            UI building blocks (ui/, layout/, catalog/, admin/, dashboard/)
lib/
  db.js                cached Mongoose connection
  models/              Mongoose models (one file each) + index.js
  auth/                session (jose JWT cookie), password hashing, guards
  payments/            payment provider abstraction (manual now, gateways later)
  storage.js           upload helper (local disk now, S3/Cloudinary later)
  catalog.js           member-aware product queries/field stripping
  config.js            site + payment account config from env
  format.js            PKR + date formatting
  serialize.js         lean doc → plain JSON
  validators/          zod schemas
scripts/seed.js        seed script
storage/uploads/       uploaded images, served by app/uploads/[folder]/[name] (payments private)
public/seed/           seeded placeholder images (committed)
proxy.js               route protection (Next 16 "proxy", formerly middleware)
```
