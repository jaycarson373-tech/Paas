# Execution and key security (design; not implemented)

Applies to the arb app (open both legs of a funding trade) and the mm app (live quoting). Both are off:
`EXECUTION_ENABLED=false` by default, and even when true the routes stop after audit with HTTP 501.

## Principles
1. **No custody.** Funds stay in the user's venue accounts. We never request keys that can withdraw or transfer.
2. **Bring your own key, trade-only.** Hyperliquid: an approved agent wallet (can trade, cannot withdraw). Other venues: API keys with trade
   permission only. Key scope is checked on submission where the venue exposes it; keys with withdrawal scope are rejected.
3. **Never client-side in plain text.** Keys are posted once over TLS to a server route and never kept in localStorage, cookies, URLs or React state
   after submit. No API ever returns a key.
4. **Envelope encryption at rest.** Per-user data key (AES-256-GCM) wrapped by a KMS master key. Only the executor service can unwrap, at order time.
5. **Separate executor.** Orders are sent by a worker on Railway, not by the Next.js apps. The web apps write intents; the worker reads, checks and sends.
6. **Idempotency, then audit, then act.** `claimIdempotencyKey` and `writeAudit` (`shared/audit.ts`) run before anything is sent. If either fails, nothing is sent.
   The kill switch is the exception to blocking: a stop request is honoured even if audit fails.
7. **Server-side risk limits on every order.** Inventory cap, daily loss cap, max open orders, max quote age, price-deviation pause, funding pause.
8. **Kill switch.** Cancels all open orders and stops all automation for the account. The venue-side revoke always works as a backstop.
9. **Self-host option.** Same executor, run by the user with keys in their own keychain.

## Arb: opening a pair
- Inputs: symbol, short venue, long venue, size per leg, max slippage.
- Send both legs as limit orders capped at max slippage. If one leg fills and the other doesn't within the timeout, unwind the filled leg and notify.
- Record fills, fees and funding per leg to compute realized APR.

## MM: quoting
- Quotes from `computeQuotes` (inventory skew, post-only, stop adding at the inventory cap). Refresh on book change or quote age.
- Optional hedge of inventory on a deep venue past a threshold.
- Must not self-trade across a user's own accounts (venue terms and market-abuse rules).

## Before enabling
- Auth (Supabase Auth) and per-user authorization on every route.
- KMS integration and key-scope verification per venue.
- Legal review (see `docs/legal-notes.md`): automated trading on a user's behalf may be a regulated activity.
