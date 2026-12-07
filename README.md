# PaaS: Perps as a Service

Four self-contained Next.js 15 apps for perp traders and points farmers. Each runs with **zero env vars** on clearly badged demo data.
Names are neutral working names from `brand.json` (see `docs/naming.md` for options).

| App | What it is | Price | Local |
|---|---|---|---|
| `apps/landing` | Umbrella site: products, funnel, pricing, waitlist, custody and risk | – | http://localhost:3000 |
| `apps/directory` | Perp DEX directory: fees, funding clock, points, token status, volume/OI, farm guides, points tracker, live funding | Free (referrals) | http://localhost:3001 |
| `apps/arb` | Funding + price-spread scanner, per-hour normalized, net of fees and slippage, realized funding, points mode, position calculator | Paid | http://localhost:3002 |
| `apps/mm` | Market-making planner: strategy builder, paper sim, cost per $1M, points tracker with regression, risk limits, kill switch | Paid | http://localhost:3003 |

How they connect: **directory** (pick a venue to farm) -> **arb** (find carry that pays you to hold the farm leg) -> **mm** (farm volume at a known cost).

## Run locally
```bash
cd apps/<name> && npm install && npm run dev
cd apps/arb && npm test        # vitest: normalization, cost model, scanner math
```

## Deploy on Vercel (4 projects, one repo)
Import the repo four times. For each project set **Root Directory** as below; framework preset Next.js; build `npm run build`.

| Vercel project | Root Directory | Env vars (all optional) |
|---|---|---|
| paas-landing | `apps/landing` | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `BILLING_ENABLED`, `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ARB`, `STRIPE_PRICE_DESK` |
| paas-directory | `apps/directory` | `LIVE_DATA_ENABLED` |
| paas-arb | `apps/arb` | `LIVE_DATA_ENABLED`, `PRO_ENABLED`, `ALERTS_ENABLED`, `EXECUTION_ENABLED`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` |
| paas-mm | `apps/mm` | `LIVE_DATA_ENABLED`, `EXECUTION_ENABLED`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` |

Every project also takes `LANDING_URL`, `DIRECTORY_URL`, `ARB_URL`, `MM_URL` (the deployed URLs) so the shared header links across apps.

Rules baked in:
- Feature flags default to **false**; anything other than `true`/`1` is false. Env is zod-parsed in each app's `src/env.ts`.
- No `NEXT_PUBLIC_` secrets. The Supabase service-role key is only read in server code.
- Exchange APIs are never called at build time: data pages are dynamic and each venue falls back to demo data on any error, with the error in the badge tooltip.
- Fund-moving or order routes claim an idempotency key and write an audit row before acting (`shared/audit.ts`). Execution is off.

| Flag | Default | Effect when `true` |
|---|---|---|
| `LIVE_DATA_ENABLED` | false | Fetch public venue APIs (Hyperliquid, Pacifica, Lighter, Extended, Paradex, Backpack, Aster) and DefiLlama, server-side |
| `PRO_ENABLED` | false | Unlock all scanner rows, realized 7d funding and full `/api/scan` (no per-user auth yet) |
| `ALERTS_ENABLED` | false | Marks alerts as live (delivery not implemented) |
| `EXECUTION_ENABLED` | false | Lets order routes pass the flag check; they still stop at 501 after audit |
| `BILLING_ENABLED` | false | Enables the Stripe checkout stub (returns 501 until implemented) |

Realized-funding history: arb keeps a server-side in-memory cache, seeded from Hyperliquid's funding history and from snapshots. For durable history,
call `GET /api/cron/record` hourly with `Authorization: Bearer $CRON_SECRET` (Vercel Pro cron or a Railway job) to write `funding_samples`.

## Supabase
Run `supabase/schema.sql`. Tables: `waitlist`, `users`, `subscriptions` (placeholder), `points_entries`, `funding_samples`, `idempotency_keys`,
`audit_log` (append-only). RLS on everywhere, no anon policies.

## Shared code without cross-app imports
`/shared` and `/brand.json` are the single source. `node scripts/sync-shared.mjs` copies them into each app's `src/shared/` (generated, committed),
so each app builds alone with Vercel Root Directory set. Edit `/shared`, never `apps/*/src/shared`.

- `shared/venues.ts`: venue registry (fees, funding interval, points, token, DefiLlama slugs, farm guides), as of 2026-12-06. Fields marked `check` need verifying.
- `shared/referrals.ts`: **the only place referral codes live.** Replace each `PLACEHOLDER`. Until then links go to the plain venue site.
- `shared/adapters.ts`: keyless public market-data adapters. Written from venue docs; not exercised live from the build sandbox (exchange APIs blocked). Verify on first live run.
- `shared/demo.ts`: deterministic demo markets, books and funding history.

## Billing
Stripe is stubbed: `apps/landing/src/app/api/checkout/route.ts`. To ship: install `stripe`, create Checkout Sessions with `STRIPE_PRICE_*`, write
`subscriptions` only from a webhook, then gate arb/mm by subscription instead of `PRO_ENABLED`.

## Docs
- `docs/competitors.md`: arbxyz, perp DEX directories, Vesper; features, pricing, weaknesses, sources and dates
- `docs/naming.md`: three options for the umbrella and each product
- `docs/legal-notes.md`: non-custodial positioning, referral disclosure, Canadian considerations (not legal advice)
- `docs/execution-and-keys.md`: non-custodial execution and key security design

## Known gaps
- Live adapters untested against real endpoints; Lighter's funding interval and Extended's OI units need confirming.
- No auth yet: `PRO_ENABLED` is per deployment, points sync has no user id.
- Alerts, Stripe checkout, execution and the Railway executor are stubs.
- Venue facts are a snapshot; several are marked unverified.
