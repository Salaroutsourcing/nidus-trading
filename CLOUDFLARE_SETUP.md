# Cloudflare migration checklist (nidus-trading)

Target account: **tradingnidus@gmail.com** (Workers Free → D1 + R2)

## Already done in this branch

- [x] vinext + Cloudflare Workers scaffolding (`vite.config.ts`, `cloudflare.config.ts`)
- [x] D1 database **nidus-trading** (`c306a07f-6ae5-4c6f-9b89-1a0d7f47a113`, APAC)
- [x] Full D1 schema (auth, catalog, orders, inquiries, invoices, quotations, shop customers)
- [x] Catalog seed into D1 (7 categories, 82 products, 4 blog posts, admin user)
- [x] Prisma on **SQLite** + `@prisma/adapter-d1@5.22.0` (matches Prisma 5.22)
- [x] Admin uploads route → **R2 only** (no Git / filesystem writes)
- [x] `/api/media/[...key]` fallback for private R2 objects
- [x] R2 bucket **nidus-product-images** (public `pub-b579f6fcb8b54148b60230f501517e64.r2.dev`)
- [x] Deploy Worker: https://nidus-trading.nidus-trading.workers.dev
- [ ] Attach `nidustrading.com` DNS / custom domain

## Confirm the linked Cloudflare account

Cursor Cloudflare MCP / `cf` auth must be the **tradingnidus@gmail.com** account.

1. Open [Cloudflare Dashboard](https://dash.cloudflare.com/) as `tradingnidus@gmail.com`
2. If MCP still shows other project DBs (e.g. unrelated names), re-authorize Cloudflare in Cursor for that email
3. Reply in chat when the dashboard account matches

## Enable R2 (required once — blocks image uploads + deploy binding)

1. Go to **R2 Object Storage**: https://dash.cloudflare.com/?to=/:account/r2
2. Click **Enable R2** (free tier is fine)
3. Reply: **R2 enabled**

Then the agent will:

- Create bucket `nidus-product-images`
- Configure public access / custom domain (`media.nidustrading.com` recommended)
- Set `R2_PUBLIC_BASE_URL` in `cloudflare.config.ts`

## Secrets / env (Workers)

After first deploy, set in Workers → `nidus-trading` → Settings → Variables:

| Name | Notes |
|---|---|
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `AUTH_TRUST_HOST` | `true` (required on Workers) |
| `AUTH_URL` / `NEXTAUTH_URL` | Final Workers URL or custom domain |
| `NEXT_PUBLIC_APP_URL` | Same public site URL |
| `ADMIN_EMAIL` | Seeded as `admin@nidustrading.com` (change password after go-live) |
| `RESEND_API_KEY` / `SALES_EMAIL` | Optional lead email |
| `R2_PUBLIC_BASE_URL` | Public R2 base (if not using binding text) |

**DateTime note:** Prisma’s D1 adapter expects ISO-8601 text for `DateTime` columns. If a raw seed wrote epoch milliseconds, run `migrations/0003_datetime_iso8601.sql` against remote D1 (or login/`findMany` will fail with “Could not convert value … to type DateTime”).

Bindings (declared in `cloudflare.config.ts`):

- `DB` → D1 `nidus-trading`
- `IMAGES` → R2 `nidus-product-images` (after R2 enable)

## Deploy

```bash
npx cf auth login
npm run deploy:vinext
```

## Local verification

```bash
# Local Next (sqlite under prisma/ — URL is relative to prisma/schema.prisma)
DATABASE_URL="file:./dev.db" ADMIN_PASSWORD='…' npm run db:seed
DATABASE_URL="file:./dev.db" npm run dev

# Workers / vinext local
npm run dev:vinext
```

Checks after deploy:

1. `/admin/login` requires credentials  
2. Product create + image upload stores **URL** in D1 and object in R2  
3. Inquiry submit writes an `Inquiry` row in D1  
4. Checkout / quote creates `Order` + `OrderItem` in D1  
5. No new large binaries committed under `public/`

## Free-tier notes

- Compress images before upload (keep Worker CPU tiny)
- D1 stores text only (image URLs/keys)
- Catalog pages stay dynamic — no full-site rebuild per product edit
- Watch D1 daily row read/write limits on Workers Free

## Seeded admin (change after go-live)

- Email: `admin@nidustrading.com`
- Password: whatever was used for the seed run (`ADMIN_PASSWORD`) — rotate immediately in production
