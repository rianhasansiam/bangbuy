# BangBuy

A Bangladesh-focused, mobile-first e-commerce storefront and administration platform.

---

## Tech Stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling & UI | Tailwind CSS 4, Radix UI / shadcn, Framer Motion, Lucide |
| State Management | Redux Toolkit 2 |
| Authentication | Auth.js (NextAuth) v5, Google OAuth, Credentials, bcryptjs |
| Validation | Zod 4 |
| Database | PostgreSQL, Prisma 7, `@prisma/adapter-pg` |
| Payments | SSLCommerz, Airwallex |
| Image Uploads | VPS filesystem, Nginx, Sharp; restricted SSH for local development |
| PDF Generation | jsPDF + jsPDF AutoTable |
| Package Manager | npm |
| Internationalization | next-intl, English site interface and retained translation catalogs |
| Automatic Translation | Native Python-venv LibreTranslate, server-only controlled generation/jobs |

---

## Installation Guide

The website uses English and serves pages at unprefixed URLs such as `/products`.
Old links such as `/en/products` redirect to `/products`. For translation tooling
development, use a dedicated local database. LibreTranslate runs in a dedicated
Python 3.11 virtual environment, uses persistent local model storage, and defaults
to `http://127.0.0.1:5001`.

To work on the translation service locally, run
`scripts/translation/install-local.sh --python python3.11`,
`scripts/translation/start-local.sh`, and `scripts/translation/verify-local.sh`.
Export `LIBRETRANSLATE_URL` when testing the worker or translation CLI.

### Prerequisites

- **Node.js** `>= 20.9.0`
- **PostgreSQL** database (local or remote)
- **npm** (comes with Node.js)

---

### Step 1 — Clone the repository

```bash
git clone <repository-url>
cd bangbuy
```

---

### Step 2 — Install dependencies

```bash
npm ci
```

> This also runs `prisma generate` automatically via the `postinstall` script.

---

### Step 3 — Set up environment variables

Create a private `.env` file in the project root and enter your local settings.

```dotenv
DATABASE_URL=postgresql://USER:PASSWORD@127.0.0.1:5432/DATABASE
AUTH_SECRET=
AUTH_URL=http://localhost:3000
SITE_URL=http://localhost:3000
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Use `openssl rand -hex 32` to generate a local authentication secret. Preserve
the existing `AUTH_SECRET` when deploying an update to keep sessions valid.
Set `DIRECT_URL` if migrations need a separate direct PostgreSQL connection.
Optional Google sign-in uses `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

Leave `STOREFRONT_ORIGIN` and `COMMERCE_ORIGIN` unset for a single-origin
deployment. For separate origins, use exact HTTPS origins and match the
`NEXT_PUBLIC_STOREFRONT_ORIGIN` and `NEXT_PUBLIC_COMMERCE_ORIGIN` build settings.
Keep existing apex and `www` carts, sessions, guest receipts and payment returns
accessible on their original hosts during any origin migration. A redirect
cannot transfer host-only cookies or browser storage. Use the
[browser state auditor](scripts/audit-browser-state.mts) on an operator-controlled
profile. Run `npm run migration:audit-browser -- --help` for usage.

---

### Step 4 — Apply database migrations

Use a separate development database for this step. When connected to the VPS
production database through the tunnel described below, skip development
migrations and resets.

```bash
npx prisma migrate dev
```

> For production environments, use `npx prisma migrate deploy` instead.

---

### Step 5 — Start the development server

```bash
npm run dev
```

The app will be available at **http://localhost:3000**.

### Connect local development to the VPS database

PostgreSQL on the VPS listens on its own loopback interface. On your computer,
start an SSH tunnel before starting Next.js:

```bash
npm run db:tunnel
npm run dev
```

The tunnel authenticates with your SSH key or prompts for the VPS SSH password,
then runs in the background. It forwards local `127.0.0.1:15432` to PostgreSQL
on the VPS at `127.0.0.1:5432`. Start it again after a reboot or disconnection.
An existing tunnel already listening on port `15432` can be reused.

Set the local `.env` connection to:

```dotenv
DATABASE_URL="postgresql://myapp:<URL-encoded-password>@127.0.0.1:15432/bangbuy_db"
```

Replace the password placeholder with the real database password, encoding
special characters (`?` becomes `%3F`). If `DIRECT_URL` is set, use the same
local tunnel connection. Fully restart `npm run dev` after changing either URL
so Prisma creates a new connection pool.

This connection accesses **production data**; local app writes affect the live
store. The production VPS `.env` continues to use port `5432` directly.

In development, ImgBB requests to `/_next/image` use BangBuy's production image
optimizer and cache. This avoids downloading large ImgBB originals over the
local connection, which can exceed Next.js's seven-second fetch timeout. Local
assets and other image hosts still use the local optimizer. The image rewrite
is disabled in production builds.

### Upload photos to your VPS from local development

`UPLOAD_DIR` is a filesystem path on the machine running Next.js. The Linux
path `/var/www/uploads/bangbuy` cannot store files on a VPS when Next.js is
running on your Mac. Select SSH storage in `.env.development.local` to send
optimized images to the VPS and return the same public URLs used in production:

```dotenv
UPLOAD_STORAGE="ssh"
UPLOAD_SSH_HOST="187.127.138.53"
UPLOAD_SSH_USER="bangbuy-upload"
UPLOAD_SSH_KEY="/absolute/path/to/.ssh/bangbuy_upload_ed25519"
# UPLOAD_SSH_PORT="22"
```

Keep the shared upload settings in `.env`:

```dotenv
UPLOAD_DIR="/var/www/uploads/bangbuy"
UPLOAD_PUBLIC_URL="http://localhost:3000/uploads"
MAX_UPLOAD_SIZE_MB="5"
```

Restart `npm run dev` after changing these settings. The SSH key must be usable
without a password prompt, and the VPS host key must already be verified in
your SSH `known_hosts`. A connection failure displays
**Upload storage is unavailable. Please try again later.** beneath the uploader.
Deleting an uploaded image uses the same storage connection.

Forms select the directory automatically under `UPLOAD_DIR`:

| Image | Directory |
|---|---|
| Banners, carousels, deals, promotions | `banners/` |
| Product primary, gallery, variant, description, and social images | `products/` |
| Category and subcategory images, including social previews | `categories/` |
| Profile and testimonial avatars | `users/` |
| Brand/manufacturer logos and social images | `other/` |

These assignments apply to new uploads. Existing image URLs retain their paths.

The VPS uses a dedicated `bangbuy-upload` account with write access to the
upload directory. Install [scripts/upload-storage.py](scripts/upload-storage.py)
as `/usr/local/lib/bangbuy/upload-storage.py`, owned by root. Its public SSH key
entry in that account's `authorized_keys` must start with:

```text
restrict,command="/usr/bin/python3 /usr/local/lib/bangbuy/upload-storage.py --root /var/www/uploads/bangbuy" ssh-ed25519 <public-key> bangbuy-development-upload
```

This key can run the upload helper only. The helper validates paths, publishes
complete images atomically, and times out stalled requests. The upload account
and the production Next.js process must both be able to write to the upload
directory; Nginx needs read access. Production defaults to filesystem storage
when `UPLOAD_STORAGE` is unset, so it does not need the development SSH key.

In the HTTPS Nginx server block, allow the 5 MB image limit plus multipart
overhead and serve the persistent directory:

```nginx
client_max_body_size 6m;

location /uploads/ {
    alias /var/www/uploads/bangbuy/;
    autoindex off;
    expires 1y;
    add_header Cache-Control "public, immutable";
    add_header X-Content-Type-Options "nosniff" always;
}
```

Run `nginx -t` before reloading Nginx. Without the size directive, Nginx can
reject images over its default request limit before the app receives them.
Verify uploads in a controlled environment by uploading an allowed image,
checking its public URL, and deleting it through the application. Confirm
invalid files and oversized requests are rejected.

---

## Airwallex payments

Airwallex uses hosted checkout. BangBuy saves the order, stock reservation and
frozen payment quote before opening the provider. The quote records the amount,
currency and exchange rate that apply to that order. The current checkout picker
hides Airwallex for new orders. Existing eligible orders can resume payment on
the same reserved order from the order page.

The customer returns to `/orders/payment-return?orderId=<id>`. Status polling and
payment retry require the registered owner's session or the guest's order-scoped
HttpOnly cookie on the original commerce origin. Guest email is optional for
Airwallex. The return page polls every 2.5 seconds for up to 60 seconds, then
offers manual refresh and access to the order. Return parameters identify the
order. Payment confirmation comes from server-side provider verification.

| Entry point | Purpose |
| --- | --- |
| `POST /api/payments/airwallex/initiate` | Starts or resumes hosted payment for an authorized order. |
| `GET /api/payments/airwallex/status/[orderId]` | Returns the verified payment state to an authorized customer. |
| `POST /api/payments/airwallex/webhook` | Verifies the provider signature and stores unique webhook events before acknowledging them. |
| `POST /api/payments/airwallex/reconcile` | Processes stored webhook events and reconciles outstanding payments with the provider. |

Provider verification checks the order and payment identities, amount, currency,
frozen quote and allowed state transitions. Verified success marks the payment
`PAID` and advances an eligible pending order to `PAYMENT_CONFIRMED`. A mismatch
can require manual review. If optional Meta Pixel tracking is configured and
allowed, Purchase is emitted after the return flow reports `SUCCEEDED` and the
authorized order record reports `AIRWALLEX`, `PAID` and no review required. Purchase
deduplication is scoped to each Pixel and order.

### Airwallex configuration and recovery

Configure these values in the private application environment.

| Setting | Purpose |
| --- | --- |
| `AIRWALLEX_ENABLED` and `AIRWALLEX_ENV` | Enablement and provider environment. Defaults are `false` and `sandbox`. |
| `AIRWALLEX_CLIENT_ID`, `AIRWALLEX_API_KEY` and `AIRWALLEX_WEBHOOK_SECRET` | Server credentials and the webhook signing secret for the same environment. |
| `AIRWALLEX_RETURN_URL` | Explicit commerce URL ending in `/orders/payment-return`. Use HTTPS in production. Sandbox supports `http://localhost:3000/orders/payment-return` for local development. |
| `AIRWALLEX_RECONCILIATION_SECRET` | Independent scheduler bearer secret of at least 32 characters. |
| `AIRWALLEX_SANDBOX_API_BASE_URL` and `AIRWALLEX_PRODUCTION_API_BASE_URL` | Optional HTTPS API overrides. Defaults are `https://api.sandbox.airwallex.com` and `https://api.airwallex.com`. |
| `AIRWALLEX_HTTP_TIMEOUT_MS` and `AIRWALLEX_WEBHOOK_TOLERANCE_SECONDS` | Defaults are 10000 milliseconds and 300 seconds. |

Set the provider dashboard webhook to `https://<commerce-host>/api/payments/airwallex/webhook`.
Keep the return and webhook URLs reachable while payments remain outstanding.
Run `POST /api/payments/airwallex/reconcile` every minute while Airwallex is
enabled, using `Authorization: Bearer <AIRWALLEX_RECONCILIATION_SECRET>`.
Store the header in a restricted curl config readable by the scheduler and use
a lock to avoid overlapping jobs. The handler processes a bounded batch per run.

Airwallex quotes use BangBuy's cached rates. BDT remains the accounting currency.
Configure `EXCHANGE_RATE_API_KEY` and schedule
`POST /api/internal/exchange-rates/refresh` with `Authorization: Bearer <CRON_SECRET>`.
The normal interval is six hours (`EXCHANGE_RATE_REFRESH_HOURS=6`). A failed
refresh retains the last valid snapshot. Keep the scheduler secrets separate.

Before a payment-related release, verify sandbox launch, cancel, failure, retry,
delayed confirmation, webhook redelivery and reconciliation on an isolated
deployment. Confirm that retries and duplicate updates settle the same order
once. If moving origins, verify existing guest and signed-in returns and receipt
access separately on both legacy hosts.

## EmailJS templates

The contact form saves submissions to **Admin → Messages**. Order notifications
are queued after a new checkout is saved. Retrying the same checkout does not
send a second order notification. An online order can still be awaiting payment
when the store receives the email.

Enable server-side API access in EmailJS and add `EMAILJS_SERVICE_ID`,
`EMAILJS_PUBLIC_KEY` and `EMAILJS_PRIVATE_KEY` to the private server environment.
Create the two templates below in the EmailJS HTML editor. For both templates,
use `bangbuyit@gmail.com` as To Email, `BangBuy` as From Name and the service's
default From Email. Leave Auto-Reply, Cc and Bcc blank.

| Template | Subject | Settings |
| --- | --- | --- |
| [Contact](templates/emailjs/contact.html) | `BangBuy contact — {{title}}` | Set Reply-To to `{{email}}` and save the template ID as `EMAILJS_CONTACT_TEMPLATE_ID`. |
| [New order](templates/emailjs/order.html) | `BangBuy order — {{order_number}}` | Leave Reply-To blank, enable **Do not save private data**, and save the template ID as `EMAILJS_ORDER_TEMPLATE_ID`. |

Restart the application after updating these values. Provider failures leave the
saved message or order available in the admin panel.

---

## Other Useful Commands

```bash
# Lint
npm run lint

# Type check and translation catalog validation
npm run typecheck
npm run i18n:validate

# Production build
npm run build

# Start production server
npm start

# Check migration status
npx prisma migrate status

# Open Prisma Studio (database GUI)
npx prisma studio
```

---

## File Structure

```
bangbuy/
├── app/                        # Next.js App Router
│   ├── (shop)/                 # Anonymous storefront and its independent root
│   ├── (private-commerce)/     # Independent private root
│   │   ├── (auth)/             # Login and registration
│   │   ├── (shop)/             # Cart, checkout, account, orders and sensitive forms
│   │   └── admin/              # Administration
│   ├── api/                    # API Route Handlers
│   ├── generated/              # Auto-generated Prisma client
│   ├── globals.css             # Global styles
│   ├── providers.tsx           # Private commerce providers only
│   ├── robots.ts               # SEO robots config
│   └── sitemap.ts              # Dynamic sitemap
│
├── components/                 # Shared React components
│   ├── layout/                 # Navbar, footer, site chrome
│   ├── product/                # Product card, gallery, etc.
│   ├── policy/                 # Policy page components
│   ├── seo/                    # JSON-LD, meta helpers
│   └── ui/                     # Base UI primitives (buttons, modals, etc.)
│
├── features/                   # Client API adapters (per domain)
│   ├── cart/
│   ├── checkout/
│   ├── orders/
│   ├── products/
│   ├── wishlist/
│   ├── profile/
│   ├── reviews/
│   ├── upload/
│   ├── admin-products/
│   ├── admin-orders/
│   ├── admin-users/
│   ├── admin-dashboard/
│   └── ...                     # Other admin feature adapters
│
├── lib/                        # Server-only utilities and services
│   ├── services/               # Core business logic (Prisma orchestration)
│   ├── auth/                   # Auth.js config, session helpers, guards
│   ├── api/                    # Response contracts, handler wrappers
│   ├── cache/                  # Cache tags and invalidation helpers
│   ├── validations/            # Shared Zod schemas
│   ├── airwallex/              # Airwallex payment integration
│   ├── payments/               # Payment utilities
│   ├── orders/                 # Order utilities
│   ├── seo/                    # SEO construction helpers
│   ├── catalog/                # Catalog helpers
│   ├── reports/                # PDF report generation
│   ├── db/                     # Database client setup
│   ├── motion/                 # Framer Motion animation presets
│   ├── money.ts                # Decimal/money helpers
│   └── utils.ts                # General utilities
│
├── store/                      # Redux store
│   ├── index.ts                # Store setup
│   └── slices/                 # Redux slices (cart, wishlist, admin domains)
│
├── hooks/                      # Custom React hooks
│
├── prisma/
│   ├── schema.prisma           # Commerce and localization schema
│   └── migrations/             # SQL migration history
│
├── public/                     # Static assets (logos, images)
├── templates/                  # EmailJS HTML templates
├── proxy.ts                    # Catalog URL canonicalization proxy
├── next.config.ts              # Next.js configuration
├── tsconfig.json               # TypeScript configuration
└── package.json                # Project dependencies and scripts
```
